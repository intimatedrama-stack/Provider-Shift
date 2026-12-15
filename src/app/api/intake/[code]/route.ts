import { requireOperator } from "@/server/guard";
import { allowRate, sameSiteWrite, tooMany } from "@/server/limits";
import { addIntakeSubmission, getIntakeQuestionsForCode, listIntakeSubmissions } from "@/server/runtime-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  if (!/^[a-z0-9]{4,32}$/i.test(code)) {
    return Response.json({ error: "Need a valid page" }, { status: 400 });
  }

  const url = new URL(request.url);
  if (url.searchParams.get("submissions") === "1") {
    const operator = await requireOperator(request);
    if (operator instanceof Response) return operator;
    const since = Number(url.searchParams.get("since") ?? 0);
    const submissions = listIntakeSubmissions(code, Number.isFinite(since) ? since : 0);
    return Response.json({ submissions }, { headers: { "cache-control": "private, no-store" } });
  }

  return Response.json(
    {
      questions: getIntakeQuestionsForCode(code),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  if (!sameSiteWrite(request)) {
    return Response.json({ error: "Not allowed" }, { status: 403 });
  }
  const { code } = await context.params;
  if (!/^[a-z0-9]{4,32}$/i.test(code)) {
    return Response.json({ error: "Need a valid page" }, { status: 400 });
  }
  if (!allowRate(`intake:post:${code}`, 40, 60_000)) return tooMany();

  const body = (await request.json().catch(() => null)) as { answers?: unknown } | Record<string, string> | null;
  if (!body) {
    return Response.json({ error: "Need answers" }, { status: 400 });
  }
  const answers = Array.isArray((body as { answers?: unknown }).answers)
    ? (body as { answers: unknown[] }).answers
    : Object.values(body);
  if (answers.length > 8) {
    return Response.json({ error: "Too many answers" }, { status: 400 });
  }
  const cleanAnswers: string[] = [];
  for (const item of answers) {
    if (typeof item !== "string" || item.length > 200) {
      return Response.json({ error: "That answer is too long" }, { status: 400 });
    }
    cleanAnswers.push(item.trim());
  }

  const saved = addIntakeSubmission(code, cleanAnswers);
  return Response.json({ ok: true, at: saved.at }, { headers: { "cache-control": "private, no-store" } });
}
