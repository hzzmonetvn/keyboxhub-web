import { createHash, createHmac } from "node:crypto";

const PROFILE_FILES = {
  default: "keybox.xml",
  rkp: "rkp.xml",
  hw: "hw.xml",
  strong: "strong.xml",
  device: "device.xml"
};

let provider = null;
let syncedIds = new Set();
let syncedProfiles = new Set();
let profileKeyIds = new Map();
let lastSync = { at: null, ok: false, uploaded: 0, deleted: 0, error: null };
let syncInFlight = null;
let resyncRequested = false;

function isValidHttpEndpoint(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim() || rawUrl.length > 2048) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.username || parsed.password) return false;
    if (parsed.protocol === "https:") return true;
    return parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
  } catch {
    return false;
  }
}

export function getCdnConfig(env = process.env) {
  const endpoint = String(env.KEYBOX_CDN_ENDPOINT || "").trim().replace(/\/+$/, "");
  const bucket = String(env.KEYBOX_CDN_BUCKET || "").trim();
  const accessKeyId = String(env.KEYBOX_CDN_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(env.KEYBOX_CDN_SECRET_ACCESS_KEY || "").trim();
  const publicUrl = String(env.KEYBOX_CDN_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  const region = String(env.KEYBOX_CDN_REGION || "auto").trim() || "auto";
  const prefix = String(env.KEYBOX_CDN_PREFIX || "").trim().replace(/^\/+|\/+$/g, "");

  return { endpoint, bucket, accessKeyId, secretAccessKey, publicUrl, region, prefix };
}

export function isCdnEnabled(env = process.env) {
  const cfg = getCdnConfig(env);
  return Boolean(
    isValidHttpEndpoint(cfg.endpoint) &&
    cfg.bucket &&
    cfg.accessKeyId &&
    cfg.secretAccessKey &&
    isValidHttpEndpoint(cfg.publicUrl)
  );
}

export function buildObjectKey(relativePath, prefix = getCdnConfig().prefix) {
  const cleanPath = String(relativePath || "").replace(/^\/+/, "");
  return prefix ? `${prefix}/${cleanPath}` : cleanPath;
}

export function getCdnPublicUrl(relativePath, env = process.env) {
  if (!isCdnEnabled(env)) return null;
  const cfg = getCdnConfig(env);
  return `${cfg.publicUrl}/${buildObjectKey(relativePath, cfg.prefix)}`;
}

export function getSyncedDownloadUrl({ id = null, profile = null } = {}, env = process.env) {
  if (!isCdnEnabled(env)) return null;
  if (id !== null && id !== undefined && id !== "") {
    const numId = Number(id);
    if (!Number.isSafeInteger(numId) || numId < 1) return null;
    return syncedIds.has(numId) ? getCdnPublicUrl(`by-id/${numId}.xml`, env) : null;
  }
  const norm = String(profile || "").trim().toLowerCase();
  const resolved = !norm || norm === "none" || norm === "random" ? "default" : norm;
  const filename = PROFILE_FILES[resolved];
  if (!filename) return null;
  return syncedProfiles.has(resolved) ? getCdnPublicUrl(filename, env) : null;
}

export function getCdnStatusSummary(env = process.env) {
  const enabled = isCdnEnabled(env);
  const cfg = getCdnConfig(env);
  return {
    enabled,
    public_url: enabled ? cfg.publicUrl : null,
    bucket: enabled ? cfg.bucket : null,
    prefix: cfg.prefix || "",
    synced_ids: syncedIds.size,
    synced_profiles: [...syncedProfiles],
    profile_keys: getProfileKeys(),
    last_sync: { ...lastSync }
  };
}

export function getProfileKeys() {
  return Object.fromEntries(profileKeyIds);
}

export function getProfileKeyId(profile) {
  return profileKeyIds.get(profile) ?? null;
}

export function resetCdnState() {
  syncedIds = new Set();
  syncedProfiles = new Set();
  profileKeyIds = new Map();
  lastSync = { at: null, ok: false, uploaded: 0, deleted: 0, error: null };
  resyncRequested = false;
}

export function configureCdnProvider(nextProvider) {
  provider = nextProvider;
}

function encodeRfc3986(value) {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function sha256Hex(data) {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key, data) {
  return createHmac("sha256", key).update(data).digest();
}

export function signS3Request({
  method,
  endpoint,
  bucket,
  region = "auto",
  accessKeyId,
  secretAccessKey,
  objectKey = "",
  query = {},
  headers = {},
  body = "",
  now = new Date()
}) {
  const endpointUrl = new URL(endpoint);
  const basePath = endpointUrl.pathname.replace(/\/+$/, "");
  const cleanKey = String(objectKey || "").replace(/^\/+/, "");
  const encodedSegments = [encodeRfc3986(bucket)];
  if (cleanKey) {
    for (const part of cleanKey.split("/")) {
      encodedSegments.push(encodeRfc3986(part));
    }
  }
  const canonicalUri = `${basePath}/${encodedSegments.join("/")}`;

  const queryEntries = Object.entries(query || {})
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => [encodeRfc3986(k), encodeRfc3986(v)])
    .sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));
  const canonicalQuery = queryEntries.map(([k, v]) => `${k}=${v}`).join("&");

  const payload = body === undefined || body === null ? "" : body;
  const payloadHash = sha256Hex(payload);
  const iso = now.toISOString();
  const amzDate = iso.replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);

  const rawHeaders = {
    host: endpointUrl.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate
  };
  for (const [k, v] of Object.entries(headers || {})) {
    if (v !== undefined && v !== null && String(v) !== "") {
      rawHeaders[k.toLowerCase()] = String(v).trim();
    }
  }

  const sortedHeaderKeys = Object.keys(rawHeaders).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${rawHeaders[k]}\n`).join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join("\n");

  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest)
  ].join("\n");

  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  const requestHeaders = { ...rawHeaders };
  delete requestHeaders.host;
  requestHeaders.authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const url = `${endpointUrl.origin}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ""}`;
  return { url, headers: requestHeaders };
}

function xmlUnescape(str) {
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function s3PutObject(cfg, objectKey, body, { contentType, cacheControl, contentDisposition } = {}) {
  const signed = signS3Request({
    method: "PUT",
    endpoint: cfg.endpoint,
    bucket: cfg.bucket,
    region: cfg.region,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    objectKey,
    headers: {
      "content-type": contentType,
      "cache-control": cacheControl,
      "content-disposition": contentDisposition
    },
    body
  });

  const res = await fetch(signed.url, {
    method: "PUT",
    headers: signed.headers,
    body,
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) {
    throw new Error(`CDN PUT ${objectKey} failed (HTTP ${res.status})`);
  }
}

async function s3DeleteObject(cfg, objectKey) {
  const signed = signS3Request({
    method: "DELETE",
    endpoint: cfg.endpoint,
    bucket: cfg.bucket,
    region: cfg.region,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    objectKey
  });

  const res = await fetch(signed.url, {
    method: "DELETE",
    headers: signed.headers,
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`CDN DELETE ${objectKey} failed (HTTP ${res.status})`);
  }
}

async function s3ListObjects(cfg, prefix) {
  const keys = [];
  let continuationToken = null;

  do {
    const query = { "list-type": "2", prefix };
    if (continuationToken) query["continuation-token"] = continuationToken;

    const signed = signS3Request({
      method: "GET",
      endpoint: cfg.endpoint,
      bucket: cfg.bucket,
      region: cfg.region,
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
      objectKey: "",
      query
    });

    const res = await fetch(signed.url, {
      method: "GET",
      headers: signed.headers,
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      throw new Error(`CDN LIST failed (HTTP ${res.status})`);
    }
    const xml = await res.text();
    for (const match of xml.matchAll(/<Key>([\s\S]*?)<\/Key>/g)) {
      keys.push(xmlUnescape(match[1]));
    }
    const isTruncated = /<IsTruncated>true<\/IsTruncated>/i.test(xml);
    const nextTokenMatch = xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/);
    continuationToken = isTruncated && nextTokenMatch ? xmlUnescape(nextTokenMatch[1]) : null;
  } while (continuationToken);

  return keys;
}

async function runWithConcurrency(items, limit, worker) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  });
  await Promise.all(workers);
}

export async function syncKeyboxesToCdn(env = process.env) {
  if (!isCdnEnabled(env) || !provider) {
    return { enabled: false, synced: false };
  }

  const cfg = getCdnConfig(env);
  const xmlHeaders = {
    contentType: "application/xml; charset=utf-8",
    contentDisposition: 'attachment; filename="keybox.xml"',
    cacheControl: "public, max-age=300, stale-while-revalidate=60"
  };

  let uploaded = 0;
  let deleted = 0;

  try {
    const validKeys = provider.getAllValidKeyboxes();
    const desiredIds = new Set();
    const uploadTasks = [];

    for (const k of validKeys) {
      const xml = provider.applyKeyboxWatermark(k.xml_content, k);
      desiredIds.add(Number(k.id));
      uploadTasks.push({
        kind: "id",
        id: Number(k.id),
        key: buildObjectKey(`by-id/${k.id}.xml`, cfg.prefix),
        body: xml,
        headers: xmlHeaders
      });
    }

    const deleteKeys = [];
    for (const [profile, filename] of Object.entries(PROFILE_FILES)) {
      const kb = profile === "default" ? provider.getRandomValidKeybox() : provider.getKeyboxByFilter(profile);
      const objectKey = buildObjectKey(filename, cfg.prefix);
      if (kb) {
        uploadTasks.push({
          kind: "profile",
          profile,
          keyId: Number(kb.id),
          key: objectKey,
          body: provider.applyKeyboxWatermark(kb.xml_content, kb),
          headers: xmlHeaders
        });
      } else {
        deleteKeys.push(objectKey);
      }
    }

    const nextIds = new Set();
    const nextProfiles = new Set();
    const nextProfileKeys = new Map();

    await runWithConcurrency(uploadTasks, 4, async (task) => {
      await s3PutObject(cfg, task.key, task.body, task.headers);
      uploaded++;
      if (task.kind === "id") nextIds.add(task.id);
      else if (task.kind === "profile") {
        nextProfiles.add(task.profile);
        nextProfileKeys.set(task.profile, task.keyId);
      }
    });

    const byIdPrefix = buildObjectKey("by-id/", cfg.prefix);
    const existingByIdKeys = await s3ListObjects(cfg, byIdPrefix);
    for (const existingKey of existingByIdKeys) {
      const suffix = existingKey.slice(byIdPrefix.length);
      const match = suffix.match(/^(\d+)\.xml$/);
      if (!match || !desiredIds.has(Number(match[1]))) {
        deleteKeys.push(existingKey);
      }
    }

    await runWithConcurrency(deleteKeys, 4, async (objectKey) => {
      await s3DeleteObject(cfg, objectKey);
      deleted++;
    });

    syncedIds = nextIds;
    syncedProfiles = nextProfiles;
    profileKeyIds = nextProfileKeys;

    const statusKey = buildObjectKey("status.json", cfg.prefix);
    const statusBody = JSON.stringify(provider.getSystemStatus(), null, 2);
    await s3PutObject(cfg, statusKey, statusBody, {
      contentType: "application/json; charset=utf-8",
      cacheControl: "public, max-age=60"
    });
    uploaded++;

    lastSync = { at: new Date().toISOString(), ok: true, uploaded, deleted, error: null };
    console.log(`[CDN] Synced ${nextIds.size} keybox(es) & ${nextProfiles.size} profile(s) (uploaded=${uploaded}, deleted=${deleted}).`);
    return { enabled: true, synced: true, uploaded, deleted };
  } catch (err) {
    lastSync = { at: new Date().toISOString(), ok: false, uploaded, deleted, error: err.message };
    console.warn("[CDN] Sync failed:", err.message);
    return { enabled: true, synced: false, uploaded, deleted, error: err.message };
  }
}

export function scheduleCdnSync(env = process.env) {
  if (!isCdnEnabled(env) || !provider) return null;
  if (syncInFlight) {
    resyncRequested = true;
    return syncInFlight;
  }

  syncInFlight = (async () => {
    try {
      do {
        resyncRequested = false;
        await syncKeyboxesToCdn(env);
      } while (resyncRequested);
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}
