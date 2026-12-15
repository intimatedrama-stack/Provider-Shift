import { requireOperator } from "@/server/guard";
import { smsMode } from "@/server/sms";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const operator = await requireOperator(request);
  if (operator instanceof Response) return operator;
  const mode = smsMode(true);
  return Response.json(mode, { headers: { "cache-control": "private, no-store" } });
}
