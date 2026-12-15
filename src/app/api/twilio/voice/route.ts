import { normalizePhone } from "@/lib/phone";
import { enqueueInbound, getDeskState } from "@/server/runtime-store";
import { smsMode, validPhone } from "@/server/sms";
import { verifyTwilioWebhook } from "@/server/twilio-webhook";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function POST(request: Request) {
  const verified = await verifyTwilioWebhook(request);
  if (!verified.ok) return verified.response;

  const { params } = verified;
  const from = normalizePhone(params.From ?? "") || (params.From ?? "").trim();
  const callSid = (params.CallSid ?? "").trim() || undefined;
  const duration = Number(params.CallDuration ?? 0);
  const desk = getDeskState();
  const mode = smsMode(true);

  const forwardTarget = desk.shiftState === "on" && validPhone(desk.forwardCallsTo) ? normalizePhone(desk.forwardCallsTo) : "";

  if (from) {
    enqueueInbound({
      id: callSid,
      from,
      body: "",
      at: new Date().toISOString(),
      kind: forwardTarget ? "answered_call" : "missed_call",
      durationSec: Number.isFinite(duration) && duration > 0 ? duration : undefined,
      source: "twilio",
    });
  }

  if (forwardTarget && mode.workNumber) {
    const xml = `<?xml version="1.0" encoding="UTF-8"?><Response><Dial callerId="${escapeXml(mode.workNumber)}" timeout="20"><Number>${escapeXml(forwardTarget)}</Number></Dial></Response>`;
    return new Response(xml, { headers: { "content-type": "text/xml" } });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?><Response><Say>This work line is quiet right now. Please send a text instead.</Say><Reject/></Response>`;
  return new Response(xml, { headers: { "content-type": "text/xml" } });
}
