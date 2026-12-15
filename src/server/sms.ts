import twilio from "twilio";
import { buildTelUri, normalizePhone } from "@/lib/phone";
import { listInboundSince } from "./runtime-store";

export type LiveProvider = "twilio" | "webhook" | "none";

function twilioConfig() {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim() ?? "";
  const token = process.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
  const from = process.env.TWILIO_PHONE_NUMBER?.trim() ?? "";
  return { sid, token, from, ready: Boolean(sid && token && from) };
}

function isPublicHttpsHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (!h || h === "localhost" || h.endsWith(".local") || h === "::1" || h === "[::1]") return false;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h)) return false;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return false;
  return true;
}

function outboundWebhookConfig() {
  const url = process.env.VOIP_OUTBOUND_WEBHOOK_URL?.trim() ?? "";
  const token = process.env.VOIP_OUTBOUND_WEBHOOK_TOKEN?.trim() ?? "";
  const from = process.env.VOIP_PHONE_NUMBER?.trim() ?? "";
  let safeUrl = "";
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:" && isPublicHttpsHost(parsed.hostname)) {
        safeUrl = parsed.toString();
      }
    } catch {
      safeUrl = "";
    }
  }
  return { url: safeUrl, token, from, ready: Boolean(safeUrl) };
}

export function smsMode(allowLive = false): {
  mode: "demo" | "live";
  provider: LiveProvider;
  workNumber: string | null;
  voiceBridgeReady: boolean;
  label: string;
} {
  const tw = twilioConfig();
  if (allowLive && tw.ready) {
    return {
      mode: "live",
      provider: "twilio",
      workNumber: tw.from,
      voiceBridgeReady: true,
      label: `Live VoIP (Twilio) · ${tw.from}`,
    };
  }
  const hook = outboundWebhookConfig();
  if (allowLive && hook.ready) {
    return {
      mode: "live",
      provider: "webhook",
      workNumber: hook.from || null,
      voiceBridgeReady: false,
      label: hook.from ? `Live VoIP · ${hook.from}` : "Live VoIP webhook connected",
    };
  }
  return {
    mode: "demo",
    provider: "none",
    workNumber: null,
    voiceBridgeReady: false,
    label: "Demo SMS · connect Phone SIM or VoIP in Me",
  };
}

function client() {
  const tw = twilioConfig();
  if (!tw.sid || !tw.token) return null;
  return twilio(tw.sid, tw.token);
}

export async function sendSms(
  to: string,
  body: string,
  allowLive = false,
): Promise<{ sid?: string; demo: boolean; provider: LiveProvider }> {
  const mode = smsMode(allowLive);
  const normalizedTo = normalizePhone(to);
  if (mode.mode === "demo" || !normalizedTo) {
    return { demo: true, provider: "none" };
  }

  if (mode.provider === "twilio" && mode.workNumber) {
    const twilioClient = client();
    if (!twilioClient) return { demo: true, provider: "none" };
    const msg = await twilioClient.messages.create({
      to: normalizedTo,
      from: mode.workNumber,
      body,
    });
    return { sid: msg.sid, demo: false, provider: "twilio" };
  }

  if (mode.provider === "webhook") {
    const hook = outboundWebhookConfig();
    if (!hook.ready) return { demo: true, provider: "none" };
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (hook.token) {
      headers.authorization = `Bearer ${hook.token}`;
    }
    const res = await fetch(hook.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        to: normalizedTo,
        from: hook.from || undefined,
        body,
      }),
    });
    if (!res.ok) {
      throw new Error(`VoIP webhook returned ${res.status}`);
    }
    return { demo: false, provider: "webhook" };
  }

  return { demo: true, provider: "none" };
}

export function validPhone(to: string): boolean {
  const digits = to.replace(/[^\d]/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function placeCall(
  to: string,
  opts?: { callbackTo?: string; allowLive?: boolean },
): Promise<{ demo: boolean; tel: string; bridged?: boolean; sid?: string }> {
  const tel = buildTelUri(to) ?? `tel:${to.replace(/[^\d+]/g, "")}`;
  const mode = smsMode(Boolean(opts?.allowLive));
  const callbackTo = opts?.callbackTo?.trim() ?? "";

  if (opts?.allowLive && mode.provider === "twilio" && mode.workNumber && validPhone(callbackTo)) {
    const twilioClient = client();
    const target = normalizePhone(to);
    const providerPhone = normalizePhone(callbackTo);
    if (twilioClient && target && providerPhone) {
      const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Dial callerId="${escapeXml(mode.workNumber)}"><Number>${escapeXml(target)}</Number></Dial></Response>`;
      const call = await twilioClient.calls.create({
        to: providerPhone,
        from: mode.workNumber,
        twiml,
      });
      return { demo: false, tel, bridged: true, sid: call.sid };
    }
  }

  return { demo: mode.mode === "demo", tel, bridged: false };
}

export async function pollInbound(
  sinceIso?: string,
  allowLive = false,
): Promise<
  Array<{
    id?: string;
    from: string;
    body: string;
    at: string;
    kind: "sms" | "missed_call" | "answered_call";
    durationSec?: number;
  }>
> {
  const queued = listInboundSince(sinceIso).map((item) => ({
    id: item.id,
    from: item.from,
    body: item.body,
    at: item.at,
    kind: item.kind,
    durationSec: item.durationSec,
  }));

  const mode = smsMode(allowLive);
  const twilioClient = client();
  if (!allowLive || mode.provider !== "twilio" || !twilioClient || !mode.workNumber) {
    return queued;
  }

  const since = sinceIso ? new Date(sinceIso) : new Date(Date.now() - 24 * 60 * 60 * 1000);
  const messages = await twilioClient.messages.list({
    to: mode.workNumber,
    dateSentAfter: since,
    limit: 50,
  });
  const calls = await twilioClient.calls.list({
    to: mode.workNumber,
    startTimeAfter: since,
    limit: 50,
  });

  const sms = messages.map((m) => ({
    id: m.sid,
    from: normalizePhone(m.from) || m.from,
    body: m.body ?? "",
    at: m.dateSent?.toISOString() ?? new Date().toISOString(),
    kind: "sms" as const,
  }));
  const voice = calls.map((c) => {
    const duration = Number(c.duration ?? 0);
    const missed = c.status === "no-answer" || c.status === "busy" || c.status === "canceled" || duration === 0;
    return {
      id: c.sid,
      from: normalizePhone(c.from) || c.from,
      body: "",
      at: c.startTime?.toISOString() ?? new Date().toISOString(),
      kind: missed ? ("missed_call" as const) : ("answered_call" as const),
      durationSec: duration,
    };
  });

  const merged = [...queued, ...sms, ...voice];
  const seen = new Set<string>();
  const deduped = merged.filter((item) => {
    const key = item.id ? `id:${item.id}` : `${item.from}|${item.kind}|${item.body}|${item.at.slice(0, 16)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return deduped.sort((a, b) => a.at.localeCompare(b.at));
}
