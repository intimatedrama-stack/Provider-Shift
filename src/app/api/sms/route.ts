import { requireOperator } from "@/server/guard";
import { allowRate, forbidden, sameSiteWrite, tooMany } from "@/server/limits";
import { sendSms, smsMode, validPhone } from "@/server/sms";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const operator = await requireOperator(request);
  if (operator instanceof Response) return operator;
  if (!sameSiteWrite(request)) return forbidden();
  if (!allowRate(`sms:${operator.sub}`, 20, 10 * 60_000)) return tooMany();

  const body = (await request.json().catch(() => null)) as { to?: string; body?: string } | null;
  const to = body?.to?.trim() ?? "";
  const text = body?.body?.trim() ?? "";
  if (!to || !text) {
    return Response.json({ error: "Need a number and a message" }, { status: 400 });
  }
  if (!validPhone(to)) {
    return Response.json({ error: "That number does not look right" }, { status: 400 });
  }
  if (text.length > 480) {
    return Response.json({ error: "Message is too long" }, { status: 400 });
  }
  try {
    const result = await sendSms(to, text, true);
    return Response.json(
      { ...result, mode: smsMode(true).mode },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch {
    return Response.json({ error: "Could not send. Try again." }, { status: 502 });
  }
}
