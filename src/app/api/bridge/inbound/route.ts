import { parseInboundBridgePayload } from "@/lib/phone";
import { allowRate, tooMany } from "@/server/limits";
import { enqueueInbound, getDeskState, verifyBridgeToken, webhookAutoReplyForState } from "@/server/runtime-store";

export const dynamic = "force-dynamic";

function extractToken(request: Request): string {
  const auth = request.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return (request.headers.get("x-shift-bridge-token") ?? "").trim();
}

export async function POST(request: Request) {
  const token = extractToken(request);
  if (!verifyBridgeToken(token)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!allowRate("bridge:inbound", 60, 60_000)) {
    return tooMany();
  }

  const contentType = request.headers.get("content-type") ?? "";
  let rawPayload: unknown = null;
  if (contentType.includes("application/x-www-form-urlencoded")) {
    const text = await request.text().catch(() => "");
    rawPayload = Object.fromEntries(new URLSearchParams(text));
  } else {
    rawPayload = await request.json().catch(() => null);
  }

  const parsed = parseInboundBridgePayload(rawPayload);
  if (!parsed) {
    return Response.json(
      { error: "Need a valid sender phone number and message (or kind: missed_call)" },
      { status: 400 },
    );
  }

  const item = enqueueInbound({
    from: parsed.from,
    body: parsed.body,
    at: parsed.at,
    kind: parsed.kind,
    durationSec: parsed.durationSec,
    source: "bridge",
  });

  const desk = getDeskState();
  const suggestedAutoReply = parsed.kind === "sms" ? webhookAutoReplyForState(desk) : null;

  return Response.json(
    {
      ok: true,
      id: item.id,
      shiftState: desk.shiftState,
      suggestedAutoReply,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
