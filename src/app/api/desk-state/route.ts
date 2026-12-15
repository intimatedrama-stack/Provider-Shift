import { normalizePhone } from "@/lib/phone";
import type { ShiftState, WorkMode } from "@/lib/types";
import { requireOperator } from "@/server/guard";
import { allowRate, forbidden, sameSiteWrite, tooMany } from "@/server/limits";
import { getDeskState, updateDeskState } from "@/server/runtime-store";
import { validPhone } from "@/server/sms";

export const dynamic = "force-dynamic";

const VALID_STATES = new Set<ShiftState>(["off", "on", "session"]);
const VALID_MODES = new Set<WorkMode>(["meet", "content", "both", "unsure"]);

export async function GET(request: Request) {
  const operator = await requireOperator(request);
  if (operator instanceof Response) return operator;
  return Response.json(getDeskState(), { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  const operator = await requireOperator(request);
  if (operator instanceof Response) return operator;
  if (!sameSiteWrite(request)) return forbidden();
  if (!allowRate(`desk:${operator.sub}`, 60, 60_000)) return tooMany();

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const patch: Parameters<typeof updateDeskState>[0] = {};
  if (typeof body.shiftState === "string" && VALID_STATES.has(body.shiftState as ShiftState)) {
    patch.shiftState = body.shiftState as ShiftState;
  }
  if (typeof body.deskOn === "boolean") {
    patch.deskOn = body.deskOn;
  }
  if (body.workMode === null || (typeof body.workMode === "string" && VALID_MODES.has(body.workMode as WorkMode))) {
    patch.workMode = body.workMode as WorkMode | null;
  }
  if (typeof body.autoReplyOff === "string") {
    patch.autoReplyOff = body.autoReplyOff.trim().slice(0, 480);
  }
  if (typeof body.autoReplySession === "string") {
    patch.autoReplySession = body.autoReplySession.trim().slice(0, 480);
  }
  if (typeof body.forwardCallsTo === "string") {
    const raw = body.forwardCallsTo.trim();
    patch.forwardCallsTo = raw && validPhone(raw) ? normalizePhone(raw) : "";
  }
  if (typeof body.intakeCode === "string" && /^[a-z0-9]{4,32}$/i.test(body.intakeCode.trim())) {
    patch.intakeCode = body.intakeCode.trim();
  }
  if (Array.isArray(body.intakeQuestions)) {
    const clean = body.intakeQuestions
      .filter((q): q is string => typeof q === "string" && q.trim().length > 0)
      .slice(0, 8)
      .map((q) => q.trim().slice(0, 160));
    if (clean.length > 0) patch.intakeQuestions = clean;
  }
  if (typeof body.rateCard === "string") {
    patch.rateCard = body.rateCard.trim().slice(0, 480);
  }

  const next = updateDeskState(patch);
  return Response.json(next, { headers: { "cache-control": "private, no-store" } });
}
