import twilio from "twilio";

export function canonicalWebhookUrl(request: Request): string {
  const url = new URL(request.url);
  const protoHeader = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const hostHeader = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host")?.trim();
  const safeProto = protoHeader === "https" || protoHeader === "http" ? protoHeader : url.protocol.replace(":", "");
  if (hostHeader && /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(hostHeader)) {
    return `${safeProto}://${hostHeader}${url.pathname}${url.search}`;
  }
  return request.url;
}

export async function verifyTwilioWebhook(
  request: Request,
): Promise<{ ok: true; params: Record<string, string> } | { ok: false; response: Response }> {
  const token = process.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
  const signature = request.headers.get("x-twilio-signature") ?? "";
  if (!token || !signature) {
    return { ok: false, response: new Response("Forbidden", { status: 403 }) };
  }
  const body = await request.text();
  const params = Object.fromEntries(new URLSearchParams(body));
  const publicUrl = canonicalWebhookUrl(request);
  const valid =
    twilio.validateRequest(token, signature, publicUrl, params) ||
    (publicUrl !== request.url && twilio.validateRequest(token, signature, request.url, params));
  if (!valid) {
    return { ok: false, response: new Response("Forbidden", { status: 403 }) };
  }
  return { ok: true, params };
}

export async function requireTwilioSignature(request: Request): Promise<Response | null> {
  const result = await verifyTwilioWebhook(request);
  return result.ok ? null : result.response;
}
