import { isQuietNow } from "./hours.ts";
import { flagEffects } from "./people.ts";
import { bufferActive, sessionBusyUntil } from "./session.ts";
import type {
  CalendarEntry,
  CalendarEntryKind,
  PersonFlag,
  Profile,
  SessionType,
  SlotConflict,
} from "./types";

const MIN = 60_000;

export const DEFAULT_BUFFER_MINUTES = 30;
export const DEFAULT_HOLD_TIMEOUT_MINUTES = 20;
export const DEFAULT_TRAVEL_BUFFER_MINUTES = 30;

export type CalendarProfile = Pick<
  Profile,
  | "shiftState"
  | "sessionStartedAt"
  | "sessionType"
  | "bufferMinutes"
  | "bufferUntil"
  | "travelBufferMinutes"
  | "holdTimeoutMinutes"
  | "currentCity"
  | "allowNights"
  | "hoursPreset"
  | "waitlistOn"
>;

export type PlaceInput = {
  id: string;
  threadId: string;
  sessionType: SessionType;
  startAt: number;
  endAt: number;
  city?: string;
  kind?: CalendarEntryKind;
  travelBufferMinutes?: number;
};

export type SlotResult = { ok: true } | { ok: false; reason: SlotConflict };

function travelMinutes(entry: { sessionType: SessionType; travelBufferMinutes?: number }, profile: CalendarProfile): number {
  if (entry.sessionType !== "outcall" && entry.sessionType !== "car") return 0;
  return entry.travelBufferMinutes ?? profile.travelBufferMinutes;
}

function afterBufferMinutes(sessionType: SessionType, profile: CalendarProfile): number {
  return sessionType === "content" ? 0 : profile.bufferMinutes;
}

export function occupiedRange(
  entry: Pick<CalendarEntry, "sessionType" | "startAt" | "endAt" | "travelBufferMinutes">,
  profile: CalendarProfile,
): { start: number; end: number } {
  const travel = travelMinutes(entry, profile) * MIN;
  const after = afterBufferMinutes(entry.sessionType, profile) * MIN;
  return {
    start: entry.startAt - travel,
    end: entry.endAt + after + travel,
  };
}

export function rangesOverlap(
  a: { start: number; end: number },
  b: { start: number; end: number },
): boolean {
  return a.start < b.end && b.start < a.end;
}

export function sameLocalDay(a: number, b: number): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
}

export function isHoldExpired(entry: CalendarEntry, now: number): boolean {
  return entry.kind === "hold" && typeof entry.holdExpiresAt === "number" && now >= entry.holdExpiresAt;
}

export function activeEntries(calendar: CalendarEntry[], now: number): CalendarEntry[] {
  return calendar.filter((e) => !isHoldExpired(e, now));
}

export function waitlistEnabled(profile: CalendarProfile): boolean {
  return profile.waitlistOn === true;
}

function cityMismatch(profile: CalendarProfile, city?: string): boolean {
  const current = profile.currentCity.trim().toLowerCase();
  const want = (city ?? "").trim().toLowerCase();
  if (!current || !want) return false;
  return current !== want;
}

export function evaluateSlot(
  input: PlaceInput,
  calendar: CalendarEntry[],
  profile: CalendarProfile,
  opts: { now: number; flags?: readonly PersonFlag[] },
): SlotResult {
  const effects = flagEffects(opts.flags ?? []);
  if (effects.refuseSlot) {
    if ((opts.flags ?? []).includes("do_not_book")) return { ok: false, reason: "do_not_book" };
    if ((opts.flags ?? []).includes("fake_bill")) return { ok: false, reason: "fake_bill" };
    if ((opts.flags ?? []).includes("iou")) return { ok: false, reason: "iou" };
    return { ok: false, reason: "do_not_book" };
  }
  if (effects.noSameDayHold && sameLocalDay(input.startAt, opts.now)) {
    return { ok: false, reason: "flake_same_day" };
  }
  if (input.endAt <= input.startAt) return { ok: false, reason: "collision" };
  if (cityMismatch(profile, input.city)) return { ok: false, reason: "wrong_city" };

  const proposedCore = { start: input.startAt, end: input.endAt };
  const proposedOcc = occupiedRange(input, profile);

  if (profile.shiftState === "session") {
    const busyUntil = sessionBusyUntil(profile, opts.now);
    if (busyUntil != null && input.startAt < busyUntil) {
      return { ok: false, reason: "in_session" };
    }
  } else if (bufferActive(profile, opts.now) && input.startAt < (profile.bufferUntil ?? 0)) {
    return { ok: false, reason: "inside_buffer" };
  }

  if (!profile.allowNights && profile.hoursPreset && profile.hoursPreset !== "manual") {
    if (isQuietNow(profile.hoursPreset, new Date(input.startAt))) {
      return { ok: false, reason: "outside_hours" };
    }
  }

  for (const entry of activeEntries(calendar, opts.now)) {
    const core = { start: entry.startAt, end: entry.endAt };
    const occ = occupiedRange(entry, profile);
    if (rangesOverlap(proposedCore, core)) return { ok: false, reason: "collision" };
    if (rangesOverlap(proposedOcc, occ)) return { ok: false, reason: "inside_buffer" };
  }

  return { ok: true };
}

export function placeHold(
  input: PlaceInput,
  calendar: CalendarEntry[],
  profile: CalendarProfile,
  opts: { now: number; flags?: readonly PersonFlag[] },
): { ok: true; entry: CalendarEntry; calendar: CalendarEntry[] } | { ok: false; reason: SlotConflict } {
  const check = evaluateSlot({ ...input, kind: "hold" }, calendar, profile, opts);
  if (!check.ok) return check;
  const timeout = profile.holdTimeoutMinutes || DEFAULT_HOLD_TIMEOUT_MINUTES;
  const entry: CalendarEntry = {
    id: input.id,
    threadId: input.threadId,
    kind: "hold",
    sessionType: input.sessionType,
    startAt: input.startAt,
    endAt: input.endAt,
    holdExpiresAt: opts.now + timeout * MIN,
    city: input.city,
    travelBufferMinutes: input.travelBufferMinutes,
  };
  return { ok: true, entry, calendar: [...calendar, entry] };
}

export function confirmHold(
  calendar: CalendarEntry[],
  holdId: string,
  now: number,
): { ok: true; calendar: CalendarEntry[] } | { ok: false; reason: SlotConflict } {
  const found = calendar.find((e) => e.id === holdId);
  if (!found || found.kind !== "hold") return { ok: false, reason: "hold_expired" };
  if (isHoldExpired(found, now)) return { ok: false, reason: "hold_expired" };
  return {
    ok: true,
    calendar: calendar.map((e) =>
      e.id === holdId ? { ...e, kind: "book" as const, holdExpiresAt: undefined } : e,
    ),
  };
}

export function expireHolds(calendar: CalendarEntry[], now: number): CalendarEntry[] {
  return calendar.filter((e) => !isHoldExpired(e, now));
}

export function cancelEntry(
  calendar: CalendarEntry[],
  entryId: string,
  opts: { now: number; alreadyTraveling?: boolean; profile: CalendarProfile },
): { calendar: CalendarEntry[]; leftover?: CalendarEntry } {
  const found = calendar.find((e) => e.id === entryId);
  const next = calendar.filter((e) => e.id !== entryId);
  if (!found) return { calendar: next };
  const travel = travelMinutes(found, opts.profile) * MIN;
  const leftAt = found.startAt - travel;
  if (opts.alreadyTraveling && found.sessionType !== "content" && opts.now >= leftAt && opts.now < found.endAt) {
    const leftover: CalendarEntry = {
      ...found,
      id: `${found.id}_travel`,
      kind: "book",
      startAt: opts.now,
      endAt: found.startAt,
      holdExpiresAt: undefined,
    };
    return { calendar: [...next, leftover], leftover };
  }
  return { calendar: next };
}

export function nextFreeWindow(
  durationMs: number,
  sessionType: SessionType,
  calendar: CalendarEntry[],
  profile: CalendarProfile,
  opts: { now: number; flags?: readonly PersonFlag[]; city?: string; threadId?: string },
): { startAt: number; endAt: number } | null {
  const step = 30 * MIN;
  const horizon = opts.now + 7 * 24 * 60 * MIN;
  for (let startAt = opts.now + step; startAt < horizon; startAt += step) {
    const endAt = startAt + durationMs;
    const check = evaluateSlot(
      {
        id: "probe",
        threadId: opts.threadId ?? "probe",
        sessionType,
        startAt,
        endAt,
        city: opts.city,
      },
      calendar,
      profile,
      { now: opts.now, flags: opts.flags },
    );
    if (check.ok) return { startAt, endAt };
  }
  return null;
}
