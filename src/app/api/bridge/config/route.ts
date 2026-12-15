import { requireOperator } from "@/server/guard";
import { allowRate, forbidden, sameSiteWrite, tooMany } from "@/server/limits";
import { getBridgeTokenInfo, rotateBridgeToken } from "@/server/runtime-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const operator = await requireOperator(request);
  if (operator instanceof Response) return operator;
  const info = getBridgeTokenInfo();
  return Response.json(info, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  const operator = await requireOperator(request);
  if (operator instanceof Response) return operator;
  if (!sameSiteWrite(request)) return forbidden();
  if (!allowRate(`bridge:rotate:${operator.sub}`, 10, 60_000)) return tooMany();
  const info = rotateBridgeToken();
  return Response.json(info, { headers: { "cache-control": "private, no-store" } });
}
