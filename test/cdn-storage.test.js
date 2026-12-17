import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import {
  isCdnEnabled,
  signS3Request,
  configureCdnProvider,
  syncKeyboxesToCdn,
  getSyncedDownloadUrl,
  resetCdnState
} from "../src/cdn-storage.js";
import { makeKeybox, trustFor } from "../test-support/fixtures.js";
import { startServer, postJson } from "../test-support/server.js";

const CDN_ENV_KEYS = [
  "KEYBOX_CDN_ENDPOINT",
  "KEYBOX_CDN_BUCKET",
  "KEYBOX_CDN_ACCESS_KEY_ID",
  "KEYBOX_CDN_SECRET_ACCESS_KEY",
  "KEYBOX_CDN_PUBLIC_URL",
  "KEYBOX_CDN_REGION",
  "KEYBOX_CDN_PREFIX"
];

const originalEnv = Object.fromEntries(CDN_ENV_KEYS.map((k) => [k, process.env[k]]));

const ecKey = makeKeybox({ alg: "ec", serial: 501, deviceId: "cdn-ec-device" });
const trust = trustFor(ecKey.certPem);
let s;
let bucket;

function setMockCdnEnv(prefix = "") {
  process.env.KEYBOX_CDN_ENDPOINT = "https://acc123.r2.cloudflarestorage.com";
  process.env.KEYBOX_CDN_BUCKET = "keybox-bucket";
  process.env.KEYBOX_CDN_ACCESS_KEY_ID = "AKIAEXAMPLE123";
  process.env.KEYBOX_CDN_SECRET_ACCESS_KEY = "secret-example-key-456";
  process.env.KEYBOX_CDN_PUBLIC_URL = "https://cdn.example.test";
  process.env.KEYBOX_CDN_REGION = "auto";
  process.env.KEYBOX_CDN_PREFIX = prefix;
}

function clearCdnEnv() {
  for (const k of CDN_ENV_KEYS) delete process.env[k];
}

function xmlEscape(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

before(async () => {
  clearCdnEnv();
  s = await startServer(trust);
  const serverFetch = globalThis.fetch;
  bucket = new Map();

  globalThis.fetch = async (url, opts = {}) => {
    const urlStr = String(url);
    if (urlStr.startsWith("https://acc123.r2.cloudflarestorage.com/keybox-bucket")) {
      const parsed = new URL(urlStr);
      const key = decodeURIComponent(parsed.pathname.replace(/^\/keybox-bucket\/?/, ""));
      const method = (opts.method || "GET").toUpperCase();

      if (method === "PUT") {
        bucket.set(key, String(opts.body || ""));
        return { ok: true, status: 200, text: async () => "" };
      }
      if (method === "DELETE") {
        bucket.delete(key);
        return { ok: true, status: 204, text: async () => "" };
      }
      if (method === "GET" && parsed.searchParams.get("list-type") === "2") {
        const prefix = parsed.searchParams.get("prefix") || "";
        const matching = [...bucket.keys()].filter((k) => k.startsWith(prefix)).sort();
        const contents = matching.map((k) => `<Contents><Key>${xmlEscape(k)}</Key></Contents>`).join("");
        const xml = `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><IsTruncated>false</IsTruncated>${contents}</ListBucketResult>`;
        return { ok: true, status: 200, text: async () => xml };
      }
      return { ok: false, status: 400, text: async () => "Unsupported mock S3 call" };
    }
    return serverFetch(url, opts);
  };
});

after(async () => {
  resetCdnState();
  configureCdnProvider(null);
  clearCdnEnv();
  for (const [k, v] of Object.entries(originalEnv)) {
    if (v !== undefined) process.env[k] = v;
  }
  await s.close();
});

beforeEach(() => {
  clearCdnEnv();
  resetCdnState();
  bucket.clear();
  s.state.fetched.length = 0;
  s.db.prepare("DELETE FROM reports").run();
  s.db.prepare("DELETE FROM keyboxes").run();
  configureCdnProvider({
    getAllValidKeyboxes: s.database.getAllValidKeyboxesForCdn,
    getRandomValidKeybox: s.database.getRandomValidKeybox,
    getKeyboxByFilter: s.database.getKeyboxByFilter,
    applyKeyboxWatermark: s.database.applyKeyboxWatermark,
    getSystemStatus: s.database.getSystemStatus
  });
});

test("CDN stays disabled when env vars are missing and makes no network calls", async () => {
  assert.equal(isCdnEnabled(), false);
  assert.equal(getSyncedDownloadUrl({ profile: "default" }), null);
  const result = await syncKeyboxesToCdn();
  assert.deepEqual(result, { enabled: false, synced: false });
  assert.equal(bucket.size, 0);
});

test("signS3Request produces deterministic AWS4-HMAC-SHA256 headers and sorted query", () => {
  const signed = signS3Request({
    method: "GET",
    endpoint: "https://acc123.r2.cloudflarestorage.com",
    bucket: "keybox-bucket",
    region: "auto",
    accessKeyId: "AKIAEXAMPLE123",
    secretAccessKey: "secret-example-key-456",
    objectKey: "",
    query: { prefix: "by-id/", "list-type": "2" },
    now: new Date("2026-12-01T15:00:00.000Z")
  });

  assert.equal(
    signed.url,
    "https://acc123.r2.cloudflarestorage.com/keybox-bucket?list-type=2&prefix=by-id%2F"
  );
  assert.equal(signed.headers["x-amz-date"], "20261201T150000Z");
  assert.match(signed.headers["x-amz-content-sha256"], /^[a-f0-9]{64}$/);
  assert.match(
    signed.headers.authorization,
    /^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE123\/20261201\/auto\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[a-f0-9]{64}$/
  );
});

test("syncKeyboxesToCdn uploads valid keyboxes, redirects /api/download, and removes revoked keys", async () => {
  setMockCdnEnv("kb");
  assert.equal(isCdnEnabled(), true);

  // Stale object in bucket should be deleted during sync
  bucket.set("kb/by-id/999.xml", "<stale/>");

  const uploadRes = await postJson(s.base, "/api/upload", { xml: ecKey.xml });
  const uploadData = await uploadRes.json();
  assert.equal(uploadRes.status, 200);
  const keyId = uploadData.id;

  const syncRes = await syncKeyboxesToCdn();
  assert.equal(syncRes.enabled, true);
  assert.equal(syncRes.synced, true);

  assert.ok(bucket.has(`kb/by-id/${keyId}.xml`));
  assert.ok(bucket.has("kb/keybox.xml"));
  assert.ok(bucket.has("kb/hw.xml"));
  assert.ok(bucket.has("kb/strong.xml"));
  assert.ok(bucket.has("kb/status.json"));
  assert.equal(bucket.has("kb/rkp.xml"), false);
  assert.equal(bucket.has("kb/device.xml"), false);
  assert.equal(bucket.has("kb/by-id/999.xml"), false);

  assert.equal(getSyncedDownloadUrl({ id: keyId }), `https://cdn.example.test/kb/by-id/${keyId}.xml`);
  assert.equal(getSyncedDownloadUrl({ profile: "default" }), "https://cdn.example.test/kb/keybox.xml");

  const statusPayload = JSON.parse(bucket.get("kb/status.json"));
  assert.equal(statusPayload.cdn_enabled, true);
  assert.equal(statusPayload.cdn_downloads.default, "https://cdn.example.test/kb/keybox.xml");
  assert.equal(statusPayload.keyboxes[0].download_url, `https://cdn.example.test/kb/by-id/${keyId}.xml`);
  assert.equal(statusPayload.cdn_download_details.default.url, "https://cdn.example.test/kb/keybox.xml");
  assert.equal(statusPayload.cdn_download_details.default.key_id, keyId);
  assert.equal(statusPayload.cdn_download_details.rkp, null);

  // GET /api/download redirects 302 to CDN
  const dlRedirect = await fetch(`${s.base}/api/download`, { redirect: "manual" });
  assert.equal(dlRedirect.status, 302);
  assert.equal(dlRedirect.headers.get("location"), "https://cdn.example.test/kb/keybox.xml");

  const dlByIdRedirect = await fetch(`${s.base}/api/download?id=${keyId}`, { redirect: "manual" });
  assert.equal(dlByIdRedirect.status, 302);
  assert.equal(dlByIdRedirect.headers.get("location"), `https://cdn.example.test/kb/by-id/${keyId}.xml`);

  // Neither format negotiation nor direct=1 may return XML from the origin.
  for (const query of ["?format=json", "?direct=1"]) {
    const response = await fetch(`${s.base}/api/download${query}`, {
      redirect: "manual", headers: { Accept: "application/json" }
    });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("location"), "https://cdn.example.test/kb/keybox.xml");
    assert.ok(!(await response.text()).includes("<AndroidAttestation>"));
  }

  // Delete keybox and resync -> CDN objects are purged and URL cleared
  assert.equal(s.database.deleteKeybox(keyId), true);
  const deletedById = await fetch(`${s.base}/api/download?id=${keyId}`, { redirect: "manual" });
  assert.equal(deletedById.status, 404);
  assert.equal(deletedById.headers.get("location"), null);
  await syncKeyboxesToCdn();
  assert.equal(bucket.has(`kb/by-id/${keyId}.xml`), false);
  assert.equal(bucket.has("kb/keybox.xml"), false);
  assert.equal(getSyncedDownloadUrl({ id: keyId }), null);
  assert.equal(getSyncedDownloadUrl({ profile: "default" }), null);

  const missingAfterDelete = await fetch(`${s.base}/api/download`, { redirect: "manual" });
  assert.equal(missingAfterDelete.status, 503);
});
