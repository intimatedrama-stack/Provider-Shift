import type { CalendarEntry } from "./types.ts";

export function formatWindow(start: number, end: number): string {
  const s = new Date(start);
  const e = new Date(end);
  const t = (d: Date) =>
    d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).toLowerCase().replace(" ", "");
  if (s.toDateString() === e.toDateString()) return `${t(s)}–${t(e)}`;
  return `${s.toLocaleDateString([], { weekday: "short" })} ${t(s)}–${t(e)}`;
}

export function flagList(
  tags: readonly string[] | undefined,
  labels: Record<string, string>,
  order: readonly string[],
): string {
  if (!tags?.length) return "";
  return order.filter((f) => tags.includes(f)).map((f) => labels[f] ?? f).join(" · ");
}

export function onTheBook(calendar: CalendarEntry[], now = Date.now()): CalendarEntry[] {
  return calendar
    .filter((e) => !(e.kind === "hold" && e.holdExpiresAt && e.holdExpiresAt <= now))
    .sort((a, b) => a.startAt - b.startAt);
}
