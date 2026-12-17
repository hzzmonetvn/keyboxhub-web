import { randomUUID } from "node:crypto";
import { getNotificationTargets } from "./notification-settings.js";

async function postNotification(channel, url, body, headers = {}) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
      redirect: "error"
    });
    if (!response.ok) {
      console.warn(`[Notifications] ${channel} failed: HTTP ${response.status}`);
      return { channel, success: false, error: `HTTP ${response.status}` };
    }
    if (channel === "Telegram" && (await response.json()).ok !== true) {
      console.warn("[Notifications] Telegram rejected the message");
      return { channel, success: false, error: "Message rejected" };
    }
    return { channel, success: true };
  } catch {
    console.warn(`[Notifications] ${channel} delivery failed`);
    return { channel, success: false, error: "Delivery failed" };
  }
}

function readCheckResult(keybox) {
  if (!keybox?.check_result) return {};
  if (typeof keybox.check_result === "object") return keybox.check_result;
  try {
    return JSON.parse(keybox.check_result);
  } catch {
    return {};
  }
}

function readSerials(keybox) {
  if (!keybox?.serials) return [];
  if (Array.isArray(keybox.serials)) return keybox.serials;
  try {
    const parsed = JSON.parse(keybox.serials);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readCertificateSummary(parsed) {
  const key = parsed?.keyboxes?.[0]?.keys?.[0];
  if (!key) return null;
  const leaf = key.certificates?.[0];
  return {
    overall: parsed.overall ?? null,
    root: key.root?.label ?? null,
    root_level: key.root?.level ?? null,
    chain_valid: key.chain?.valid ?? null,
    leaf_serial: leaf?.serialHex ?? null,
    expires_at: leaf?.notAfter ?? null,
    revocation: key.revocation?.status ?? null
  };
}

export async function notifyKeyboxEvent(event, keybox, previousStatus = null, systemStatus = {}) {
  const results = await Promise.all(getNotificationTargets().map(config =>
    sendKeyboxNotification(config, event, keybox, previousStatus, systemStatus)
  ));
  return results.flat();
}

export async function sendKeyboxNotification(config, event, keybox, previousStatus = null, systemStatus = {}) {
  const webhookUrl = config.webhook_enabled ? config.webhook_url : "";
  const botToken = config.telegram_enabled ? config.telegram_bot_token : "";
  const chatId = config.telegram_chat_id;
  if (!webhookUrl && !(botToken && chatId)) return [];

  const parsed = readCheckResult(keybox);
  const payload = {
    event_id: randomUUID(),
    event,
    occurred_at: new Date().toISOString(),
    previous_status: previousStatus,
    keybox: {
      id: keybox.id,
      device_id: keybox.device_id,
      algorithm: keybox.algorithm,
      status: keybox.status,
      is_softbanned: keybox.is_softbanned === 1,
      is_rkp: keybox.is_rkp === 1,
      manufacturer: parsed.manufacturer || null,
      source: keybox.source || "user_upload",
      uploaded_at: keybox.uploaded_at,
      last_checked_at: keybox.last_checked_at,
      banned_at: keybox.banned_at,
      serials: readSerials(keybox),
      certificate: readCertificateSummary(parsed)
    },
    system_status: systemStatus
  };
  const deliveries = [];
  if (webhookUrl) {
    const headers = config.webhook_token
      ? { Authorization: `Bearer ${config.webhook_token}` }
      : {};
    deliveries.push(postNotification("Webhook", webhookUrl, payload, headers));
  }
  if (botToken && chatId) {
    const title = event === "keybox.test" ? "Test notification"
      : event === "keybox.added" ? "New keybox added"
      : event === "keybox.banned" ? "Keybox revoked" : "Keybox status updated";
    const status = previousStatus ? `${previousStatus} → ${keybox.status}` : keybox.status;
    const text = [
      `Keybox Hub — ${title}`,
      `Key: #${keybox.id}`,
      `Device: ${String(keybox.device_id).slice(0, 1000)}`,
      `Status: ${status}${payload.keybox.is_softbanned ? " (Softban)" : ""}`,
      `Source: ${String(payload.keybox.source).slice(0, 1000)}`,
      `Pool: ${systemStatus.strong_count} Strong / ${systemStatus.device_count} Device`,
      `Time: ${payload.occurred_at}`
    ].join("\n");
    deliveries.push(postNotification("Telegram", `https://api.telegram.org/bot${botToken}/sendMessage`, {
      chat_id: chatId,
      text
    }));
  }
  return Promise.all(deliveries);
}
