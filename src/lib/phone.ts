import type { MsgKind, WorkLine } from "./types";

/**
 * Strips non-digit characters while preserving a leading `+` when present.
 * Returns empty string if no digits are found.
 */
export function sanitizePhoneDigits(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Normalizes North American 10-digit numbers to E.164 (`+1XXXXXXXXXX`) and
 * preserves international E.164 numbers (`+<digits>`).
 */
export function normalizePhone(input: string): string {
  const clean = sanitizePhoneDigits(input);
  if (!clean) return "";
  if (clean.startsWith("+")) return clean;
  if (clean.length === 10) return `+1${clean}`;
  if (clean.length === 11 && clean.startsWith("1")) return `+${clean}`;
  return clean;
}

/**
 * Compares two phone strings regardless of formatting (`(555) 010-1001` vs `+15550101001`).
 */
export function phonesMatch(a: string, b: string): boolean {
  const da = a.replace(/\D/g, "");
  const db = b.replace(/\D/g, "");
  if (!da || !db) return false;
  if (da === db) return true;
  if (da.length >= 10 && db.length >= 10) {
    return da.slice(-10) === db.slice(-10);
  }
  return false;
}

/**
 * Builds a safe `sms:` URI for handing off an outbound text to the device's
 * current phone SIM or default SMS/VoIP messaging app.
 */
export function buildSmsUri(phone: string, body: string): string | null {
  const target = normalizePhone(phone);
  if (!target || !/^\+?\d{7,15}$/.test(target)) return null;
  const text = body.trim();
  if (!text) return `sms:${target}`;
  return `sms:${target}?body=${encodeURIComponent(text)}`;
}

/**
 * Builds a safe `tel:` URI for dialing directly from the device's phone SIM or VoIP dialer.
 */
export function buildTelUri(phone: string): string | null {
  const target = normalizePhone(phone);
  if (!target || !/^\+?\d{7,15}$/.test(target)) return null;
  return `tel:${target}`;
}

export function isSimWorkLine(line: WorkLine): boolean {
  return line === "this_sim" || line === "this_phone";
}

export function isVoipWorkLine(line: WorkLine): boolean {
  return line === "twilio" || line === "voip" || line === "shift_number";
}

export interface ParsedInboundEvent {
  from: string;
  body: string;
  at: string;
  kind: Extract<MsgKind, "sms" | "missed_call" | "answered_call">;
  durationSec?: number;
}

/**
 * Normalizes inbound webhook JSON payloads from phone SIM forwarders
 * (Android SMS Forwarder, Tasker, MacroDroid, iOS Shortcuts) and VoIP
 * bridges (Zapier, Make, Telnyx, VoIP.ms, OpenPhone).
 */
export function parseInboundBridgePayload(payload: unknown): ParsedInboundEvent | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const obj = payload as Record<string, unknown>;

  // Support nested Telnyx / generic event envelope `{ data: { payload: ... } }`
  const nested =
    obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)
      ? ((obj.data as Record<string, unknown>).payload as Record<string, unknown> | undefined) ??
        (obj.data as Record<string, unknown>)
      : obj;

  const rawFrom =
    pickString(nested, ["from", "sender", "phone", "number", "fromNumber", "From", "caller"]) ||
    pickNestedString(nested, "from", "phone_number");

  const from = normalizePhone(rawFrom);
  if (!from || from.replace(/\D/g, "").length < 7 || from.replace(/\D/g, "").length > 15) {
    return null;
  }

  const rawKind = pickString(nested, ["kind", "type", "event", "event_type"]).toLowerCase();
  let kind: ParsedInboundEvent["kind"] = "sms";
  if (rawKind.includes("missed") || rawKind === "no-answer" || rawKind === "busy") {
    kind = "missed_call";
  } else if (rawKind.includes("call") || rawKind === "voice") {
    kind = "answered_call";
  }

  const body = pickString(nested, ["body", "text", "message", "content", "Body", "sms"]).slice(0, 1000);
  if (kind === "sms" && !body) {
    return null;
  }

  const durationRaw = nested.durationSec ?? nested.duration ?? nested.CallDuration;
  const durationNum = typeof durationRaw === "number" ? durationRaw : Number(durationRaw);
  const durationSec = Number.isFinite(durationNum) && durationNum >= 0 ? Math.min(durationNum, 86400) : undefined;

  const atRaw = pickString(nested, ["at", "timestamp", "receivedAt", "date"]);
  const parsedAt = atRaw ? Date.parse(atRaw) : Number.NaN;
  const at = Number.isFinite(parsedAt) ? new Date(parsedAt).toISOString() : new Date().toISOString();

  return { from, body, at, kind, durationSec };
}

function pickString(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return "";
}

function pickNestedString(obj: Record<string, unknown>, key: string, childKey: string): string {
  const val = obj[key];
  if (val && typeof val === "object" && !Array.isArray(val)) {
    const child = (val as Record<string, unknown>)[childKey];
    if (typeof child === "string" && child.trim()) return child.trim();
  }
  return "";
}
