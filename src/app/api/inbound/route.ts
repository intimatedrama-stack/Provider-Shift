import { requireOperator } from "@/server/guard";
import { allowRate, tooMany } from "@/server/limits";
import { pollInbound, smsMode } from "@/server/sms";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const operator = await requireOperator(request);
  if (operator instanceof Response) return operator;
  if (!allowRate(`inbound:${operator.sub}`, 60, 60_000)) return tooMany();

  const url = new URL(request.url);
  const sinceRaw = url.searchParams.get("since");
  const earliest = Date.now() - 24 * 60 * 60 * 1000;
  const parsed = sinceRaw ? Date.parse(sinceRaw) : Number.NaN;
  const since = Number.isFinite(parsed) ? new Date(Math.max(parsed, earliest)).toISOString() : undefined;
  const mode = smsMode(true);

  try {
    const items = await pollInbound(since, true);
    return Response.json(
      { mode: mode.mode, items },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch {
    return Response.json({ error: "Could not read the work line." }, { status: 502 });
  }
}
