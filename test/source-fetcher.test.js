import assert from "node:assert/strict";
import { test } from "node:test";
import {
  normaliseKeyboxBody,
  normaliseTelegramChannelUrl,
  extractTelegramChannelUsername,
  extractTelegramPageData,
  fetchFromTelegramChannel
} from "../src/source-fetcher.js";

const SAMPLE_XML = `<?xml version="1.0"?>
<AndroidAttestation>
  <NumberOfKeyboxes>1</NumberOfKeyboxes>
  <Keybox DeviceID="test-device">
    <Key algorithm="ecdsa" />
  </Keybox>
</AndroidAttestation>`;

function rot13(str) {
  return str.replace(/[A-Za-z]/g, (c) => {
    const base = c <= "Z" ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

test("normaliseKeyboxBody handles direct XML", () => {
  assert.equal(normaliseKeyboxBody(`  ${SAMPLE_XML}  `), SAMPLE_XML);
});

test("normaliseKeyboxBody handles single-layer Base64 XML", () => {
  const b64 = Buffer.from(SAMPLE_XML, "utf-8").toString("base64");
  assert.equal(normaliseKeyboxBody(b64), SAMPLE_XML);
});

test("normaliseKeyboxBody handles Hex -> Base64 -> XML (KOW .extra format)", () => {
  const b64 = Buffer.from(SAMPLE_XML, "utf-8").toString("base64");
  const hex = Buffer.from(b64, "utf-8").toString("hex");
  assert.equal(normaliseKeyboxBody(hex), SAMPLE_XML);
});

test("normaliseKeyboxBody handles 10-layer Base64 -> Hex -> ROT13 -> XML (Integrity-Box Megatron format)", () => {
  let payload = Buffer.from(rot13(SAMPLE_XML), "utf-8").toString("hex");
  for (let i = 0; i < 10; i++) {
    payload = Buffer.from(payload, "utf-8").toString("base64");
  }
  assert.equal(normaliseKeyboxBody(payload), SAMPLE_XML);
});

test("normaliseKeyboxBody handles Specter scrambled Base64 XML", () => {
  const std = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const src = "1dgWnocayqxU3r6vA5lCIPYfHmkV08b4tz+KMsp2NQ9LRXihODwSj7BEFJ/ZuGTe";
  const b64 = Buffer.from(SAMPLE_XML, "utf-8").toString("base64");
  const scrambled = [...b64].map((c) => {
    const idx = std.indexOf(c);
    return idx >= 0 ? src[idx] : c;
  }).join("");
  assert.equal(normaliseKeyboxBody(scrambled), SAMPLE_XML);
});

test("normaliseKeyboxBody returns null on empty, JSON catalog, or invalid text", () => {
  assert.equal(normaliseKeyboxBody(""), null);
  assert.equal(normaliseKeyboxBody("   \n  "), null);
  assert.equal(normaliseKeyboxBody('{"keyboxes":[{"id":51,"status":"valid"}]}'), null);
  assert.equal(normaliseKeyboxBody("not-a-valid-keybox-payload-12345"), null);
});

test("normaliseTelegramChannelUrl normalises public channels and rejects private/invalid links", () => {
  assert.equal(normaliseTelegramChannelUrl("@keyboxstrong"), "https://t.me/s/keyboxstrong");
  assert.equal(normaliseTelegramChannelUrl("https://t.me/keyboxstrong"), "https://t.me/s/keyboxstrong");
  assert.equal(normaliseTelegramChannelUrl("https://t.me/s/keyboxstrong?before=12"), "https://t.me/s/keyboxstrong");
  assert.equal(normaliseTelegramChannelUrl("https://telegram.me/yuriiroot"), "https://t.me/s/yuriiroot");
  assert.deepEqual(extractTelegramChannelUsername("@my_channel_01"), {
    username: "my_channel_01",
    canonicalUrl: "https://t.me/s/my_channel_01"
  });

  assert.equal(normaliseTelegramChannelUrl("https://t.me/+AbCdEfGhIjK"), null);
  assert.equal(normaliseTelegramChannelUrl("https://t.me/joinchat/12345"), null);
  assert.equal(normaliseTelegramChannelUrl("https://t.me/ab"), null);
  assert.equal(normaliseTelegramChannelUrl("https://example.com/keybox.xml"), null);
  assert.equal(normaliseTelegramChannelUrl("http://t.me/keyboxstrong"), null);
});

test("extractTelegramPageData extracts inline XML, Base64, external links, and attachments", () => {
  const escapedXml = SAMPLE_XML.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const b64Xml = Buffer.from(SAMPLE_XML.replace("test-device", "b64-device"), "utf-8").toString("base64");
  const html = `
    <div class="tgme_page_widget">
      <a href="/s/testchan?before=100" class="tme_messages_more" data-before="100"></a>
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="testchan/101">
          <div class="tgme_widget_message_text">Fresh keybox:<pre>${escapedXml}</pre></div>
        </div>
      </div>
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="testchan/102">
          <div class="tgme_widget_message_text">Encoded: ${b64Xml} <a href="https://raw.githubusercontent.com/user/repo/main/keybox.xml">link</a> <a href="https://t.me/testchan/102">self</a></div>
        </div>
      </div>
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="testchan/103">
          <div class="tgme_widget_message_document_title">strong_keybox.xml</div>
        </div>
      </div>
    </div>
  `;

  const parsed = extractTelegramPageData(html, "testchan");
  assert.equal(parsed.nextBefore, "100");
  assert.equal(parsed.posts.length, 3);
  assert.equal(parsed.posts[0].xmlSnippets[0], SAMPLE_XML);
  assert.ok(parsed.posts[1].xmlSnippets[0].includes("b64-device"));
  assert.deepEqual(parsed.posts[1].links, ["https://raw.githubusercontent.com/user/repo/main/keybox.xml"]);
  assert.deepEqual(parsed.posts[2].attachments, ["strong_keybox.xml"]);
});

test("fetchFromTelegramChannel paginates, fetches linked keyboxes, and supports MTProto attachments", async () => {
  const linkedXml = SAMPLE_XML.replace("test-device", "linked-device");
  const docXml = SAMPLE_XML.replace("test-device", "doc-device");

  const page1 = `
    <div class="tgme_page_widget">
      <a href="/s/testchan?before=50" class="tme_messages_more" data-before="50"></a>
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="testchan/51">
          <div class="tgme_widget_message_text"><a href="https://raw.githubusercontent.com/user/repo/main/keybox.xml">raw</a></div>
        </div>
      </div>
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="testchan/52">
          <div class="tgme_widget_message_document_title">drop.xml</div>
        </div>
      </div>
    </div>
  `;
  const page2 = `
    <div class="tgme_page_widget">
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="testchan/49">
          <div class="tgme_widget_message_text">${SAMPLE_XML.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>
        </div>
      </div>
    </div>
  `;

  const mockFetch = async (url) => {
    const u = String(url);
    if (u === "https://t.me/s/testchan") return new Response(page1, { status: 200 });
    if (u === "https://t.me/s/testchan?before=50") return new Response(page2, { status: 200 });
    if (u.startsWith("https://raw.githubusercontent.com/user/repo/main/keybox.xml")) {
      return new Response(linkedXml, { status: 200 });
    }
    return new Response("Not found", { status: 404 });
  };

  const result = await fetchFromTelegramChannel("Test Channel", "@testchan", {
    fetch: mockFetch,
    maxPages: 2,
    mtprotoDownloader: async (username, posts) => {
      assert.equal(username, "testchan");
      assert.equal(posts.length, 1);
      assert.equal(posts[0].msgId, 52);
      return [{ postRef: "testchan/52", filename: "drop.xml", buffer: Buffer.from(docXml, "utf-8") }];
    }
  });

  assert.equal(result.attachmentCount, 1);
  assert.equal(result.mtprotoDownloaded, 1);
  assert.equal(result.candidates.length, 3);
  assert.ok(result.candidates.some(c => c.xml.includes("linked-device")));
  assert.ok(result.candidates.some(c => c.xml.includes("test-device")));
  assert.ok(result.candidates.some(c => c.xml.includes("doc-device")));
});

test("fetchFromTelegramChannel defaults to scanning only the 1 newest attachment on 1 page", async () => {
  const newestXml = SAMPLE_XML.replace("test-device", "newest-device");
  const page1 = `
    <div class="tgme_page_widget">
      <a href="/s/testchan?before=50" class="tme_messages_more" data-before="50"></a>
      <div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="testchan/50"><div class="tgme_widget_message_document_title">old.xml</div></div></div>
      <div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="testchan/51"><div class="tgme_widget_message_document_title">mid.xml</div></div></div>
      <div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="testchan/52"><div class="tgme_widget_message_document_title">latest.xml</div></div></div>
    </div>
  `;

  let fetchedPages = 0;
  let downloadedIds = [];
  const result = await fetchFromTelegramChannel("Test Channel", "@testchan", {
    fetch: async () => {
      fetchedPages++;
      return new Response(page1, { status: 200 });
    },
    mtprotoDownloader: async (_username, posts) => {
      downloadedIds = posts.map(p => p.msgId);
      return [{ postRef: "testchan/52", filename: "latest.xml", buffer: Buffer.from(newestXml, "utf-8") }];
    }
  });

  assert.equal(fetchedPages, 1);
  assert.deepEqual(downloadedIds, [52]);
  assert.equal(result.candidates.length, 1);
  assert.ok(result.candidates[0].xml.includes("newest-device"));
});
