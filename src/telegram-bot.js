import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getSystemStatus, getKeyboxWithManufacturer, applyKeyboxWatermark } from "./db.js";

let pollingAbortController = null;
let isPollingRunning = false;

export function getTelegramBotToken() {
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_TOKEN.trim()) {
    return process.env.TELEGRAM_BOT_TOKEN.trim();
  }

  const settingsPath = join(process.cwd(), "data", "notification-settings.json");
  if (existsSync(settingsPath)) {
    try {
      const data = JSON.parse(readFileSync(settingsPath, "utf8"));
      if (Array.isArray(data.subscribers)) {
        for (const sub of data.subscribers) {
          if (sub.telegram_bot_token && typeof sub.telegram_bot_token === "string" && sub.telegram_bot_token.trim()) {
            return sub.telegram_bot_token.trim();
          }
        }
      }
    } catch (err) {
      console.warn("[TelegramBot] Error reading notification-settings.json:", err.message);
    }
  }

  return null;
}

export function htmlEscape(str) {
  if (typeof str !== "string") return String(str ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const DIVIDER = "━━━━━━━━━━━━━━━━━━";

function bar(count, max, width = 8) {
  if (!count || !max) return "";
  const filled = Math.max(1, Math.round((count / max) * width));
  return `${"▰".repeat(filled)}${"▱".repeat(Math.max(0, width - filled))}`;
}

const STATUS_DOT = { strong: "🟢", device: "🟡", unavailable: "🔴" };

export function buildHelpText() {
  return [
    `🤖 <b>Keybox Hub Bot</b>`,
    `<i>Working keyboxes straight from Telegram</i>`,
    DIVIDER,
    `▸ <code>/status</code> — Pool overview &amp; manufacturer mix`,
    `▸ <code>/list</code> — Browse every available keybox`,
    `▸ <code>/keybox</code> — Get the best available keybox`,
    `▸ <code>/keybox rkp</code> — RKP keybox (Google ECDSA root)`,
    `▸ <code>/keybox hw</code> — Hardware OEM keybox`,
    `▸ <code>/keybox device</code> — Device Integrity keybox`,
    `▸ <code>/keybox &lt;id&gt;</code> — Specific keybox (e.g. <code>/keybox 80</code>)`,
    `▸ <code>/help</code> — This message`
  ].join("\n");
}

export function buildStatusText(status) {
  const statusBadge = (status.status || "UNKNOWN").toUpperCase();
  const dot = STATUS_DOT[String(status.status || "").toLowerCase()] || "⚪";
  const lastUpdated = status.last_updated
    ? `${new Date(status.last_updated).toISOString().replace("T", " ").slice(0, 19)} UTC`
    : "N/A";
  const entries = Object.entries(status.manufacturers || {}).sort(([, a], [, b]) => b - a);
  const max = entries.reduce((top, [, count]) => Math.max(top, count), 0);

  const lines = [
    `📊 <b>Keybox Hub</b> · Pool Status`,
    `${dot} <b>${statusBadge}</b> · <b>${status.total_valid || 0}</b> of ${status.total_keys || 0} available`,
    DIVIDER,
    `<blockquote>├ Strong      <b>${status.strong_count || 0}</b>`,
    `├ Device      <b>${status.device_count || 0}</b>`,
    `└ Softbanned  <b>${status.softbanned_count || 0}</b></blockquote>`
  ];
  if (entries.length) {
    lines.push(``);
    lines.push(`🏷 <b>Manufacturers</b>`);
    for (const [name, count] of entries) {
      lines.push(`${bar(count, max)} <b>${count}</b> · ${htmlEscape(name)}`);
    }
  }
  lines.push(``);
  lines.push(`<i>Updated ${htmlEscape(lastUpdated)}</i>`);
  lines.push(`/list to browse · /keybox to grab one`);
  return lines.join("\n");
}

export function buildListText(keyboxes) {
  if (!keyboxes || keyboxes.length === 0) {
    return "⚠️ <i>No working keyboxes available right now. Check back soon.</i>";
  }

  const lines = [
    `📋 <b>Available Keyboxes</b> · ${keyboxes.length}`,
    DIVIDER
  ];

  for (const kb of keyboxes) {
    const typeTag = kb.is_rkp ? "RKP" : "HW";
    const statusTag = (kb.status || "UNKNOWN").toUpperCase();
    const deviceName = kb.device_id || kb.name || "Unknown device";
    lines.push(`▸ <b>#${kb.id}</b> · <b>${statusTag}</b> [${typeTag}]${kb.manufacturer ? ` · ${htmlEscape(kb.manufacturer)}` : ""}`);
    lines.push(`   <code>${htmlEscape(deviceName)}</code>`);
    lines.push(`   ⤷ <code>/keybox ${kb.id}</code>`);
  }

  lines.push(``);
  lines.push(`<i>Shortcuts:</i> <code>rkp</code> · <code>hw</code> · <code>device</code> · <code>none</code>`);
  return lines.join("\n");
}

export function buildCaption(keybox) {
  const statusUpper = (keybox.status || "VALID").toUpperCase();
  const typeTag = keybox.is_rkp ? "RKP" : "HW";
  const device = keybox.device_id || "Unknown device";
  const alg = keybox.algorithm || "N/A";
  const source = keybox.source || "user_upload";

  return [
    `🔑 <b>Keybox #${keybox.id}</b>`,
    DIVIDER,
    `<blockquote>🏷 Manufacturer: <b>${htmlEscape(keybox.manufacturer || "Unknown")}</b>`,
    `📶 Status: <b>${statusUpper}</b> [${typeTag}]`,
    `⚙️ Algorithm: <code>${htmlEscape(alg)}</code></blockquote>`,
    `📱 Device: <code>${htmlEscape(device)}</code>`,
    `📦 Source: <i>${htmlEscape(source)}</i>`,
    ``,
    `<i>Verified by Keybox Hub</i>`
  ].join("\n");
}

export async function sendMessage(token, chatId, text, options = {}) {
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const body = {
    chat_id: chatId,
    text,
    parse_mode: options.parse_mode || "HTML",
    disable_web_page_preview: true
  };
  if (options.reply_markup) body.reply_markup = options.reply_markup;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000)
    });
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn(`[TelegramBot] sendMessage failed: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

export async function sendDocument(token, chatId, filename, content, caption = "", options = {}) {
  const url = `https://api.telegram.org/bot${token}/sendDocument`;
  const form = new FormData();
  form.append("chat_id", String(chatId));

  const blob = new Blob([content], { type: "application/xml" });
  form.append("document", blob, filename);

  if (caption) {
    form.append("caption", caption);
    form.append("parse_mode", "HTML");
  }
  if (options.reply_markup) form.append("reply_markup", JSON.stringify(options.reply_markup));

  try {
    const res = await fetch(url, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(15000)
    });
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn(`[TelegramBot] sendDocument failed: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

export async function deleteWebhook(token, dropPendingUpdates = true) {
  const url = `https://api.telegram.org/bot${token}/deleteWebhook`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ drop_pending_updates: dropPendingUpdates }),
      signal: AbortSignal.timeout(10000)
    });
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn(`[TelegramBot] deleteWebhook failed: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

export async function handleTelegramUpdate(token, update) {
  if (!update || typeof update !== "object") return;

  if (update.callback_query) {
    await handleCallbackQuery(token, update.callback_query);
    return;
  }

  const msg = update.message;
  if (!msg || !msg.text || !msg.chat?.id) return;

  const rawText = msg.text.trim();
  if (!rawText.startsWith("/")) return;

  const match = rawText.match(/^\/([a-zA-Z0-9_]+)(?:@\w+)?(?:\s+(.*))?$/);
  if (!match) return;

  const command = match[1].toLowerCase();
  const rawArg = (match[2] || "").trim();
  const chatId = msg.chat.id;

  try {
    switch (command) {
      case "start":
      case "help": {
        await sendMessage(token, chatId, buildHelpText());
        break;
      }
      case "status": {
        const status = getSystemStatus();
        await sendMessage(token, chatId, buildStatusText(status), {
          reply_markup: {
            inline_keyboard: [[
              { text: "📋 Browse keyboxes", callback_data: "list" },
              { text: "🔑 Grab a keybox", callback_data: "keybox" }
            ]]
          }
        });
        break;
      }
      case "list": {
        const status = getSystemStatus();
        await sendMessage(token, chatId, buildListText(status.keyboxes || []), {
          reply_markup: {
            inline_keyboard: [[{ text: "📊 Pool status", callback_data: "status" }]]
          }
        });
        break;
      }
      case "keybox": {
        const criteria = rawArg || "none";
        const keybox = getKeyboxWithManufacturer(criteria);

        if (!keybox) {
          const notFoundText = [
            `❌ <b>No matching keybox found</b>`,
            ``,
            `Nothing available for: <code>${htmlEscape(criteria)}</code>.`,
            `Try <code>/list</code> to see what's currently in the pool.`
          ].join("\n");
          await sendMessage(token, chatId, notFoundText);
          break;
        }

        const watermarkedXml = applyKeyboxWatermark(keybox.xml_content, keybox);
        const caption = buildCaption(keybox);
        await sendDocument(token, chatId, "keybox.xml", watermarkedXml, caption);
        break;
      }
      default: {
        // In private chat, give guidance; in groups, stay silent on unknown commands
        if (msg.chat.type === "private") {
          await sendMessage(token, chatId, "Unknown command. Send <code>/help</code> to see available commands.");
        }
        break;
      }
    }
  } catch (err) {
    console.error(`[TelegramBot] Error handling command /${command}:`, err);
  }
}

async function answerCallbackQuery(token, callbackQueryId, text = "") {
  const url = `https://api.telegram.org/bot${token}/answerCallbackQuery`;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callback_query_id: callbackQueryId, text }),
      signal: AbortSignal.timeout(10000)
    });
  } catch (err) {
    console.warn(`[TelegramBot] answerCallbackQuery failed: ${err.message}`);
  }
}

async function handleCallbackQuery(token, callbackQuery) {
  const chatId = callbackQuery.message?.chat?.id;
  const data = String(callbackQuery.data || "").toLowerCase();
  const id = callbackQuery.id;
  if (!chatId) return;

  try {
    if (data === "status") {
      await answerCallbackQuery(token, id);
      await sendMessage(token, chatId, buildStatusText(getSystemStatus()), {
        reply_markup: {
          inline_keyboard: [[
            { text: "📋 Browse keyboxes", callback_data: "list" },
            { text: "🔑 Grab a keybox", callback_data: "keybox" }
          ]]
        }
      });
      return;
    }
    if (data === "list") {
      await answerCallbackQuery(token, id);
      await sendMessage(token, chatId, buildListText(getSystemStatus().keyboxes || []), {
        reply_markup: { inline_keyboard: [[{ text: "📊 Pool status", callback_data: "status" }]] }
      });
      return;
    }
    if (data === "keybox") {
      const keybox = getKeyboxWithManufacturer("none");
      if (!keybox) {
        await answerCallbackQuery(token, id, "No keybox available");
        return;
      }
      await answerCallbackQuery(token, id);
      const watermarkedXml = applyKeyboxWatermark(keybox.xml_content, keybox);
      await sendDocument(token, chatId, "keybox.xml", watermarkedXml, buildCaption(keybox));
      return;
    }
    await answerCallbackQuery(token, id);
  } catch (err) {
    console.error(`[TelegramBot] Error handling callback "${data}":`, err);
  }
}

async function sleep(ms, signal) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (signal) {
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
    }
  });
}

async function runPollingLoop(token, signal) {
  let offset = 0;
  console.log("[TelegramBot] Initializing Telegram bot long polling...");

  // Drop pending updates on startup to prevent flooding from stale backlogs
  await deleteWebhook(token, true);

  while (!signal.aborted) {
    try {
      const url = `https://api.telegram.org/bot${token}/getUpdates?offset=${offset}&timeout=20&allowed_updates=["message"]`;
      const res = await fetch(url, { signal, signalTimeout: 30000 });

      if (!res.ok) {
        if (res.status === 409) {
          console.warn("[TelegramBot] Conflict detected (409), resetting webhook...");
          await deleteWebhook(token, false);
        }
        await sleep(3000, signal);
        continue;
      }

      const data = await res.json();
      if (!data.ok || !Array.isArray(data.result)) {
        await sleep(2000, signal);
        continue;
      }

      for (const update of data.result) {
        offset = update.update_id + 1;
        await handleTelegramUpdate(token, update);
      }
    } catch (err) {
      if (signal.aborted) break;
      // Network timeout / connection error - wait and retry
      await sleep(3000, signal);
    }
  }

  console.log("[TelegramBot] Telegram bot polling stopped.");
}

export function startTelegramBot() {
  const token = getTelegramBotToken();
  if (!token) {
    console.log("[TelegramBot] No Telegram bot token configured; bot polling not started.");
    return null;
  }

  if (isPollingRunning) {
    console.log("[TelegramBot] Bot polling is already active.");
    return pollingAbortController;
  }

  pollingAbortController = new AbortController();
  isPollingRunning = true;

  // Run in background without blocking server initialization
  runPollingLoop(token, pollingAbortController.signal).finally(() => {
    isPollingRunning = false;
  });

  return pollingAbortController;
}

export function stopTelegramBot() {
  if (pollingAbortController && isPollingRunning) {
    pollingAbortController.abort();
    isPollingRunning = false;
  }
}
