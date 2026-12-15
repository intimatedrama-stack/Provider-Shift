import { requireOperator } from "@/server/guard";
import { allowRate, forbidden, sameSiteWrite, tooMany } from "@/server/limits";
import { placeCall, smsMode, validPhone } from "@/server/sms";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const operator = await requireOperator(request);
  if (operator instanceof Response) return operator;
  if (!sameSiteWrite(request)) return forbidden();
  if (!allowRate(`call:${operator.sub}`, 30, 10 * 60_000)) return tooMany();

  const body = (await request.json().catch(() => null)) as { to?: string; callbackTo?: string } | null;
  const to = body?.to?.trim() ?? "";
  const callbackTo = body?.callbackTo?.trim() ?? "";
  if (!to) {
    return Response.json({ error: "Need a number" }, { status: 400 });
  }
  if (!validPhone(to)) {
    return Response.json({ error: "That number does not look right" }, { status: 400 });
  }
  if (callbackTo && !validPhone(callbackTo)) {
    return Response.json({ error: "Callback number does not look right" }, { status: 400 });
  }
  try {
    const result = await placeCall(to, { callbackTo, allowLive: true });
    return Response.json(
      { ...result, mode: smsMode(true).mode },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch {
    return Response.json({ error: "Could not start the call." }, { status: 502 });
  }
}
