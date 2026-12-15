const hits = new Map<string, number[]>();

export function sameSiteWrite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return true;
  if (site) return false;
  const origin = request.headers.get("origin");
  return Boolean(origin && origin !== "null");
}

export function allowRate(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const start = now - windowMs;
  const next = (hits.get(key) ?? []).filter((t) => t > start);
  if (next.length >= limit) {
    hits.set(key, next);
    return false;
  }
  next.push(now);
  hits.set(key, next);
  return true;
}

export function tooMany(): Response {
  return Response.json({ error: "Slow down a minute." }, { status: 429 });
}

export function forbidden(): Response {
  return Response.json({ error: "Not allowed" }, { status: 403 });
}

/** Live Twilio is only for the private-app owner or a team admin — never a random signed-in visitor. */
export function isWorkLineOperator(identity: {
  kind: string;
  appVisibility?: string;
  teamRole?: string;
}): boolean {
  if (identity.kind !== "person") return false;
  if (identity.appVisibility === "private") return true;
  return identity.appVisibility === "team" && identity.teamRole === "admin";
}
