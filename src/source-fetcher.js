import { analyzeKeybox, decodeKeyboxBytes } from "./analyzer.js";
import { addKeyboxSkipDuplicate, getAllSources, updateSourceStatus, setMeta, touchLastUpdated } from "./db.js";
import AdmZip from "adm-zip";

const SPECTER_SRC_ALPHABET = "1dgWnocayqxU3r6vA5lCIPYfHmkV08b4tz+KMsp2NQ9LRXihODwSj7BEFJ/ZuGTe";
const SPECTER_DST_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const SPECTER_CHAR_MAP = {};
for (let i = 0; i < SPECTER_SRC_ALPHABET.length; i++) {
  SPECTER_CHAR_MAP[SPECTER_SRC_ALPHABET[i]] = SPECTER_DST_ALPHABET[i];
}

function rot13(str) {
  return str.replace(/[A-Za-z]/g, (c) => {
    const base = c <= "Z" ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

function extractXmlFromCandidate(text) {
  if (!text) return null;
  if (text.includes("<AndroidAttestation")) return text;

  const rot = rot13(text);
  if (rot.includes("<AndroidAttestation")) return rot;

  const compact = text.replace(/[\s\t\r\n]+/g, "");
  if (compact.length > 20 && compact.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(compact)) {
    try {
      const unhex = Buffer.from(compact, "hex").toString("utf-8");
      if (unhex.includes("<AndroidAttestation")) return unhex;

      const unhexRot = rot13(unhex);
      if (unhexRot.includes("<AndroidAttestation")) return unhexRot;

      const b64Clean = unhex.replace(/[\s\t\r\n]+/g, "");
      if (b64Clean.length >= 16 && /^[A-Za-z0-9+/=]+$/.test(b64Clean)) {
        const b64Dec = Buffer.from(b64Clean, "base64").toString("utf-8");
        if (b64Dec.includes("<AndroidAttestation")) return b64Dec;

        const b64Rot = rot13(b64Dec);
        if (b64Rot.includes("<AndroidAttestation")) return b64Rot;
      }
    } catch {}
  }

  return null;
}

/**
 * Normalise body text into standard keybox XML.
 * Handles direct XML, multi-layer Base64, Hex -> Base64/ROT13, and Specter scrambled Base64.
 */
export function normaliseKeyboxBody(body) {
  if (!body) return null;
  const str = typeof body === "string" ? body.trim() : decodeKeyboxBytes(body).trim();
  if (!str) return null;

  const direct = extractXmlFromCandidate(str);
  if (direct) return direct;

  const clean = str.replace(/[\s\t\r\n]+/g, "");
  if (!clean) return null;

  // 1. Try iterative Base64 (up to 15 layers), checking XML / ROT13 / Hex at each layer
  let cur = clean;
  for (let round = 0; round < 15; round++) {
    if (cur.length < 16 || !/^[A-Za-z0-9+/=]+$/.test(cur)) break;
    let next;
    try {
      next = Buffer.from(cur, "base64").toString("utf-8");
    } catch {
      break;
    }
    if (!next || next === cur || /[\x00-\x08\x0e-\x1f]/.test(next)) break;

    const match = extractXmlFromCandidate(next);
    if (match) return match;

    cur = next.replace(/[\s\t\r\n]+/g, "");
  }

  // 2. Try Specter scrambled base64
  try {
    let unscrambled = "";
    for (const c of clean) {
      unscrambled += SPECTER_CHAR_MAP[c] || c;
    }
    const dec = Buffer.from(unscrambled, "base64").toString("utf-8");
    if (dec.includes("<AndroidAttestation")) return dec;
  } catch {}

  return null;
}

/**
 * Fetch candidate keyboxes from Specter catalog (rawbin.dpejoh.com)
 */
async function fetchFromSpecter(catalogUrl) {
  const candidates = [];
  try {
    const origin = new URL(catalogUrl).origin;
    const res = await fetch(`${catalogUrl}?ts=${Date.now()}`, {
      headers: { "Cache-Control": "no-cache", "User-Agent": "KeyBoxChecker/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const catalog = await res.json();
    const entries = catalog.entries || [];

    // Filter non-revoked entries (allow both Strong and Softbanned/Device)
    const nonRevoked = entries.filter(e => e.revoked === false && e.source && e.version);

    for (const entry of nonRevoked) {
      try {
        const keyUrl = `${origin}/key/${encodeURIComponent(entry.source)}/${encodeURIComponent(entry.version)}?ts=${Date.now()}`;
        const keyRes = await fetch(keyUrl, {
          headers: { "Cache-Control": "no-cache", "User-Agent": "KeyBoxChecker/1.0" },
          signal: AbortSignal.timeout(10000),
        });
        if (!keyRes.ok) continue;
        const text = await keyRes.text();
        const xml = normaliseKeyboxBody(text);
        if (xml) {
          candidates.push({
            sourceName: `Specter:${entry.source}/${entry.version}`,
            xml,
            meta: entry
          });
        }
      } catch (err) {
        console.warn(`[Looter] Failed to fetch Specter key ${entry.source}/${entry.version}:`, err.message);
      }
    }
  } catch (err) {
    console.error("[Looter] Error fetching Specter catalog:", err.message);
  }
  return candidates;
}

const TELEGRAM_RESERVED_PATHS = new Set([
  "s", "share", "addstickers", "addemoji", "joinchat", "proxy", "socks", "iv", "bg", "setlanguage", "contact"
]);

/**
 * Extract and validate a public Telegram channel username from @handle or t.me URL.
 */
export function extractTelegramChannelUsername(input) {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (!raw || raw.length > 2048) return null;

  if (raw.startsWith("@")) {
    const username = raw.slice(1).trim();
    if (!/^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(username)) return null;
    if (TELEGRAM_RESERVED_PATHS.has(username.toLowerCase())) return null;
    return { username, canonicalUrl: `https://t.me/s/${username}` };
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  if (host !== "t.me" && host !== "telegram.me") return null;

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length === 0) return null;

  const username = segments[0].toLowerCase() === "s" ? segments[1] : segments[0];
  if (!username || username.startsWith("+")) return null;
  if (!/^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(username)) return null;
  if (TELEGRAM_RESERVED_PATHS.has(username.toLowerCase())) return null;

  return { username, canonicalUrl: `https://t.me/s/${username}` };
}

export function normaliseTelegramChannelUrl(input) {
  return extractTelegramChannelUsername(input)?.canonicalUrl || null;
}

function decodeHtmlEntities(str) {
  if (!str) return "";
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    });
}

function htmlToPlainText(html) {
  if (!html) return "";
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|pre|li|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeHtmlEntities(withBreaks).trim();
}

function extractXmlSnippet(text) {
  const normalized = normaliseKeyboxBody(text);
  if (!normalized) return null;
  const match = normalized.match(/(?:<\?xml[^?]*\?>\s*)?<AndroidAttestation[\s\S]*?<\/AndroidAttestation>/i);
  return match ? match[0].trim() : normalized;
}

function isCandidateKeyboxUrl(urlStr) {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    const blockedHosts = [
      "t.me", "telegram.me", "telegram.org", "telesco.pe",
      "youtube.com", "youtu.be", "twitter.com", "x.com",
      "instagram.com", "facebook.com", "discord.gg", "discord.com",
      "claude.ai"
    ];
    if (blockedHosts.some(b => host === b || host.endsWith(`.${b}`))) return false;

    const lower = urlStr.toLowerCase();
    if (/\.(png|jpe?g|gif|webp|mp4|mkv|apk|pdf)(\?|$)/i.test(lower)) return false;

    return (
      host === "raw.githubusercontent.com" ||
      host === "gist.githubusercontent.com" ||
      host === "gist.github.com" ||
      host === "gitlab.com" ||
      host === "gitea.com" ||
      host === "pastebin.com" ||
      host === "hastebin.com" ||
      /\.(xml|zip|txt|enc)(\?|$)/i.test(lower) ||
      lower.includes("keybox") ||
      lower.includes("/raw/") ||
      lower.endsWith("/key")
    );
  } catch {
    return false;
  }
}

/**
 * Parse a Telegram t.me/s/<channel> HTML page into structured post candidates.
 */
export function extractTelegramPageData(html, channelUsername = "") {
  const posts = [];
  if (typeof html !== "string" || !html) return { posts, nextBefore: null };

  const beforeMatch = html.match(/class="tme_messages_more[^"]*"[^>]*data-before="(\d+)"/i)
    || html.match(/href="\/s\/[^"?]+\?before=(\d+)"/i);
  const nextBefore = beforeMatch ? beforeMatch[1] : null;

  const chunks = html.split(/<div class="tgme_widget_message_wrap[^"]*">/);
  for (let i = 1; i < chunks.length; i++) {
    const chunk = chunks[i];
    const postMatch = chunk.match(/data-post="([^"]+)"/i);
    const postRef = postMatch ? postMatch[1] : (channelUsername ? `${channelUsername}/post-${i}` : `post-${i}`);
    const msgIdMatch = postRef.match(/\/(\d+)$/);
    const msgId = msgIdMatch ? Number(msgIdMatch[1]) : null;

    const xmlSnippets = [];
    const seenXml = new Set();
    const pushXml = (candidateText) => {
      const xml = extractXmlSnippet(candidateText);
      if (xml && xml.includes("<AndroidAttestation") && !seenXml.has(xml)) {
        seenXml.add(xml);
        xmlSnippets.push(xml);
      }
    };

    const codeMatches = chunk.matchAll(/<(?:pre|code)[^>]*>([\s\S]*?)<\/(?:pre|code)>/gi);
    for (const m of codeMatches) {
      pushXml(htmlToPlainText(m[1]));
    }

    const textMatch = chunk.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    if (textMatch) {
      const plainText = htmlToPlainText(textMatch[1]);
      pushXml(plainText);
      for (const token of plainText.split(/\s+/)) {
        if (token.length >= 64) pushXml(token);
      }
    }

    const links = [];
    const seenLinks = new Set();
    const linkMatches = chunk.matchAll(/<a[^>]+href="(https:\/\/[^"]+)"/gi);
    for (const m of linkMatches) {
      const decodedUrl = decodeHtmlEntities(m[1]).trim();
      if (isCandidateKeyboxUrl(decodedUrl) && !seenLinks.has(decodedUrl)) {
        seenLinks.add(decodedUrl);
        links.push(decodedUrl);
      }
    }

    const attachments = [];
    const docMatches = chunk.matchAll(/<div class="tgme_widget_message_document_title[^"]*"[^>]*>([\s\S]*?)<\/div>/gi);
    for (const m of docMatches) {
      const filename = htmlToPlainText(m[1]);
      const lower = filename.toLowerCase();
      if (lower.endsWith(".xml") || lower.endsWith(".zip") || lower.endsWith(".txt") || lower.endsWith(".enc") || lower.includes("keybox")) {
        attachments.push(filename);
      }
    }

    if (xmlSnippets.length > 0 || links.length > 0 || attachments.length > 0) {
      posts.push({ postRef, msgId, xmlSnippets, links, attachments });
    }
  }

  return { posts, nextBefore };
}

/**
 * Fetch candidate keybox from a direct raw URL (supports XML, Base64, Hex, and ZIP archives)
 */
async function fetchFromRawUrl(name, url, fetchImpl = globalThis.fetch) {
  const candidates = [];
  try {
    const u = url.includes("?") ? `${url}&ts=${Date.now()}` : `${url}?ts=${Date.now()}`;
    const res = await fetchImpl(u, {
      headers: { 
        "Cache-Control": "no-cache", 
        "User-Agent": "Mozilla/5.0 (Linux; Android) KeyboxHub/1.0" 
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Check if response is a ZIP file (magic bytes PK\x03\x04)
    if (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
      try {
        const zip = new AdmZip(buffer);
        for (const entry of zip.getEntries()) {
          if (entry.isDirectory || entry.entryName.includes("__MACOSX")) continue;
          if (entry.entryName.toLowerCase().endsWith(".xml") || entry.entryName.toLowerCase().includes("keybox")) {
            const text = decodeKeyboxBytes(entry.getData());
            const xml = normaliseKeyboxBody(text);
            if (xml) {
              candidates.push({
                sourceName: `${name} [${entry.entryName}]`,
                xml,
                meta: { url, entry: entry.entryName }
              });
            }
          }
        }
      } catch (zipErr) {
        console.warn(`[Looter] Failed to parse zip from "${name}":`, zipErr.message);
      }
    } else {
      const text = decodeKeyboxBytes(buffer);
      const xml = normaliseKeyboxBody(text);
      if (xml) {
        candidates.push({
          sourceName: name,
          xml,
          meta: { url }
        });
      }
    }
  } catch (err) {
    console.warn(`[Looter] Failed to fetch from raw URL source "${name}":`, err.message);
  }
  return candidates;
}

/**
 * Fetch candidate keyboxes from a public Telegram channel via https://t.me/s/<username>.
 * Extracts inline XML / Base64 / Hex / Specter payloads and keybox links from recent posts.
 * Optionally uses GramJS MTProto if TELEGRAM_API_ID + TELEGRAM_API_HASH + TELEGRAM_SESSION_STRING are configured.
 */
export async function fetchFromTelegramChannel(name, url, options = {}) {
  const channel = extractTelegramChannelUsername(url);
  if (!channel) {
    throw new Error("Invalid public Telegram channel URL or @username");
  }

  const fetchImpl = options.fetch || globalThis.fetch;
  const maxPages = Math.max(1, Math.min(Number(options.maxPages) || 1, 5));
  const maxLinks = Math.max(1, Math.min(Number(options.maxLinks) || 3, 25));
  const maxAttachments = Math.max(1, Math.min(Number(options.maxAttachments) || 1, 10));

  const candidates = [];
  const seenXml = new Set();
  const seenLinks = new Set();
  const attachmentPosts = [];

  const pushCandidate = (sourceName, xml, meta) => {
    if (!xml || seenXml.has(xml)) return;
    seenXml.add(xml);
    candidates.push({ sourceName, xml, meta });
  };

  let pageUrl = channel.canonicalUrl;
  for (let page = 0; page < maxPages && pageUrl; page++) {
    const res = await fetchImpl(pageUrl, {
      headers: {
        "Cache-Control": "no-cache",
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 KeyboxHub/1.0"
      },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const html = await res.text();
    if (!html.includes("tgme_page_widget") && !html.includes("tgme_widget_message")) {
      throw new Error("Channel is private or does not have public web preview enabled");
    }

    const { posts, nextBefore } = extractTelegramPageData(html, channel.username);
    for (const post of [...posts].reverse()) {
      const postSource = `${name} (t.me/${post.postRef})`;
      for (const xml of post.xmlSnippets) {
        pushCandidate(postSource, xml, { channel: channel.username, post: post.postRef, via: "telegram_text" });
      }
      for (const link of post.links) {
        if (!seenLinks.has(link) && seenLinks.size < maxLinks) {
          seenLinks.add(link);
          const linked = await fetchFromRawUrl(postSource, link, fetchImpl);
          for (const item of linked) {
            pushCandidate(item.sourceName, item.xml, { ...item.meta, channel: channel.username, post: post.postRef, via: "telegram_link" });
          }
        }
      }
      if (post.attachments.length > 0 && post.msgId) {
        attachmentPosts.push({ msgId: post.msgId, postRef: post.postRef, attachments: post.attachments });
      }
    }

    pageUrl = nextBefore ? `${channel.canonicalUrl}?before=${nextBefore}` : null;
  }

  let mtprotoDownloaded = 0;
  if (attachmentPosts.length > 0) {
    const downloader = options.mtprotoDownloader || (await loadOptionalMtprotoDownloader());
    if (downloader) {
      try {
        const latestAttachments = [...attachmentPosts]
          .sort((a, b) => b.msgId - a.msgId)
          .slice(0, maxAttachments);
        const downloaded = await downloader(channel.username, latestAttachments);
        for (const item of downloaded || []) {
          const decoded = Buffer.isBuffer(item.buffer)
            ? decodeKeyboxBytes(item.buffer)
            : String(item.text || "");
          if (Buffer.isBuffer(item.buffer) && item.buffer.length >= 4 && item.buffer[0] === 0x50 && item.buffer[1] === 0x4b) {
            const zip = new AdmZip(item.buffer);
            for (const entry of zip.getEntries()) {
              if (entry.isDirectory || entry.entryName.includes("__MACOSX")) continue;
              const xml = extractXmlSnippet(decodeKeyboxBytes(entry.getData()));
              if (xml) {
                pushCandidate(`${name} (t.me/${item.postRef} [${entry.entryName}])`, xml, { channel: channel.username, post: item.postRef, via: "telegram_mtproto_zip" });
                mtprotoDownloaded++;
              }
            }
          } else {
            const xml = extractXmlSnippet(decoded);
            if (xml) {
              pushCandidate(`${name} (t.me/${item.postRef} [${item.filename || "file"}])`, xml, { channel: channel.username, post: item.postRef, via: "telegram_mtproto_doc" });
              mtprotoDownloaded++;
            }
          }
        }
      } catch (err) {
        console.warn(`[Looter] MTProto attachment fetch failed for @${channel.username}:`, err.message);
      }
    }
  }

  return {
    candidates,
    attachmentCount: attachmentPosts.reduce((sum, p) => sum + p.attachments.length, 0),
    mtprotoDownloaded
  };
}

async function loadOptionalMtprotoDownloader() {
  const apiId = Number(process.env.TELEGRAM_API_ID);
  const apiHash = process.env.TELEGRAM_API_HASH?.trim();
  const sessionStr = process.env.TELEGRAM_SESSION_STRING?.trim();
  if (!Number.isFinite(apiId) || !apiHash || !sessionStr) return null;

  try {
    const [{ TelegramClient }, { StringSession }] = await Promise.all([
      import("telegram"),
      import("telegram/sessions/index.js")
    ]);
    return async (username, attachmentPosts) => {
      const client = new TelegramClient(new StringSession(sessionStr), apiId, apiHash, { connectionRetries: 2 });
      client.setLogLevel("none");
      await client.connect();
      try {
        const ids = attachmentPosts.map(p => p.msgId);
        const messages = await client.getMessages(username, { ids });
        const out = [];
        for (let i = 0; i < messages.length; i++) {
          const msg = messages[i];
          if (!msg?.media) continue;
          const buffer = await client.downloadMedia(msg);
          if (Buffer.isBuffer(buffer)) {
            out.push({
              postRef: attachmentPosts[i]?.postRef || `${username}/${msg.id}`,
              filename: attachmentPosts[i]?.attachments?.[0] || "keybox.xml",
              buffer
            });
          }
        }
        return out;
      } finally {
        await client.destroy();
      }
    };
  } catch {
    return null;
  }
}

/**
 * Main Looting function:
 * 1. Fetches from all enabled 3rd-party sources
 * 2. Runs KeyBoxChecker against the latest Google CRL
 * 3. IF status is strictly STRONG -> loot (add to DB)
 * 4. IF duplicate -> skip
 */
export async function fetchAndLootThirdPartySources(trustData) {
  console.log("[Looter] Starting 3rd-party keybox fetch & loot cycle (Strong + Device)...");
  const sources = getAllSources().filter(s => s.enabled === 1);
  const results = {
    started_at: new Date().toISOString(),
    sources_checked: sources.length,
    looted_count: 0,
    looted_strong_count: 0,
    looted_device_count: 0,
    skipped_duplicate_count: 0,
    rejected_invalid_count: 0,
    upgraded_count: 0,
    details: []
  };

  for (const src of sources) {
    let candidates = [];
    try {
      if (src.type === "specter") {
        candidates = await fetchFromSpecter(src.url);
        updateSourceStatus(src.id, `OK (Found ${candidates.length} candidate(s))`);
      } else if (src.type === "telegram_channel") {
        const tgRes = await fetchFromTelegramChannel(src.name, src.url);
        candidates = tgRes.candidates;
        const attachNote = tgRes.attachmentCount > 0 && tgRes.mtprotoDownloaded === 0
          ? `; ${tgRes.attachmentCount} file(s) need MTProto`
          : "";
        updateSourceStatus(src.id, `OK (Found ${candidates.length} candidate(s)${attachNote})`);
      } else {
        candidates = await fetchFromRawUrl(src.name, src.url);
        updateSourceStatus(src.id, `OK (Found ${candidates.length} candidate(s))`);
      }
    } catch (err) {
      updateSourceStatus(src.id, `Error: ${err.message}`);
      continue;
    }

    for (const cand of candidates) {
      try {
        const analysis = await analyzeKeybox(cand.xml, trustData);
        const deviceId = analysis.keyboxes.map(k => k.deviceId).join(", ") || "Unknown Device";

        // Filter out revoked certificates or broken chains/keys
        const isPass = analysis.overall === "pass" || analysis.overall === "warn";
        const hasRevocations = analysis.keyboxes.some(kb => 
          kb.keys.some(k => k.revocation?.hits && k.revocation.hits.length > 0)
        );
        const hasBrokenChain = analysis.keyboxes.some(kb => 
          kb.keys.some(k => k.status === "fail" || k.chain?.valid === false || (k.privateKey && !k.privateKey.matchesLeafCertificate))
        );

        if (!isPass || hasRevocations || hasBrokenChain) {
          results.rejected_invalid_count++;
          results.details.push({
            source: cand.sourceName,
            deviceId,
            action: "rejected_invalid",
            overall: analysis.overall,
            isSoftbanned: !!analysis.isSoftbanned,
            reason: hasRevocations 
              ? "Keybox certificate has been revoked by Google CRL" 
              : "Keybox certificate chain or private key is invalid"
          });
          continue;
        }

        // Key is valid (either Strong or Device)! Attempt to loot, skip if duplicate
        const dbRes = addKeyboxSkipDuplicate(cand.xml, analysis, "3rd-party-looter", cand.sourceName);

        if (dbRes.upgraded) {
          results.upgraded_count++;
          results.details.push({
            source: cand.sourceName,
            deviceId: dbRes.deviceId,
            key_id: dbRes.id,
            action: "upgraded",
            status: dbRes.status,
            isRkp: !!dbRes.isRkp,
            qualityScore: dbRes.qualityScore,
            previousScore: dbRes.previousScore,
            isSoftbanned: !!analysis.isSoftbanned,
            message: `Tự động nâng cấp keybox #${dbRes.id} (${dbRes.deviceId}) từ ${cand.sourceName} với bản chất lượng cao hơn (Điểm: ${dbRes.previousScore} -> ${dbRes.qualityScore})`
          });
          console.log(`[Looter] UPGRADED keybox #${dbRes.id} (${dbRes.deviceId}) from ${cand.sourceName}!`);
        } else if (dbRes.skipped) {
          results.skipped_duplicate_count++;
          results.details.push({
            source: cand.sourceName,
            deviceId,
            key_id: dbRes.id,
            action: "skipped_duplicate",
            status: dbRes.status,
            reason: dbRes.reason
          });
          console.log(`[Looter] Skipped duplicate key (${deviceId}, status=${dbRes.status}) from ${cand.sourceName}`);
        } else {
          results.looted_count++;
          if (dbRes.status === "strong") results.looted_strong_count++;
          if (dbRes.status === "device") results.looted_device_count++;

          results.details.push({
            source: cand.sourceName,
            deviceId,
            key_id: dbRes.id,
            action: "looted",
            status: dbRes.status,
            isSoftbanned: !!analysis.isSoftbanned,
            message: `Successfully looted new ${dbRes.status} keybox #${dbRes.id} (${deviceId})`
          });
          console.log(`[Looter] LOOTED new ${dbRes.status} keybox #${dbRes.id} (${deviceId}) from ${cand.sourceName}!`);
        }
      } catch (checkErr) {
        console.error(`[Looter] Error testing candidate from ${cand.sourceName}:`, checkErr.message);
      }
    }
  }

  const now = new Date().toISOString();
  setMeta("last_looted_at", now);
  if (results.looted_count > 0) {
    touchLastUpdated();
  }

  console.log(`[Looter] Cycle completed: Looted=${results.looted_count} (Strong=${results.looted_strong_count}, Device=${results.looted_device_count}), Skipped Duplicate=${results.skipped_duplicate_count}, Invalid=${results.rejected_invalid_count}.`);
  return results;
}
