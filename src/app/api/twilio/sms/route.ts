import { normalizePhone } from "@/lib/phone";
import { enqueueInbound, getDeskState, webhookAutoReplyForState } from "@/server/runtime-store";
import { smsMode } from "@/server/sms";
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

function twiml(message?: string | null) {
  if (!message) {
    return `<?xml version="1.0" encoding="UTF-8"?><Response></Response>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`;
}

export async function POST(request: Request) {
  const verified = await verifyTwilioWebhook(request);
  if (!verified.ok) return verified.response;

  const { params } = verified;
  const from = normalizePhone(params.From ?? "") || (params.From ?? "").trim();
  const body = (params.Body ?? "").trim().slice(0, 1000);
  const messageSid = (params.MessageSid ?? "").trim() || undefined;

  if (from && body) {
    enqueueInbound({
      id: messageSid,
      from,
      body,
      at: new Date().toISOString(),
      kind: "sms",
      source: "twilio",
    });
  }

  const mode = smsMode(true);
  if (mode.mode === "demo") {
    return new Response(twiml(), { headers: { "content-type": "text/xml" } });
  }

  const desk = getDeskState();
  const autoReply = webhookAutoReplyForState(desk);
  return new Response(twiml(autoReply), {
    headers: { "content-type": "text/xml" },
  });
}
