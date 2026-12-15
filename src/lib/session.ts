import type { Profile, SessionType, ShiftState } from "./types";

const MIN = 60_000;

export function isInSession(profile: Pick<Profile, "shiftState">): boolean {
  return profile.shiftState === "session";
}

export function workLineSilent(profile: Pick<Profile, "shiftState">): boolean {
  return profile.shiftState === "off" || profile.shiftState === "session";
}

export function applyStartSession(
  profile: Profile,
  type: SessionType,
  now = Date.now(),
): Profile {
  return {
    ...profile,
    shiftState: "session",
    sessionType: type,
    sessionStartedAt: now,
    sessionEndedAt: null,
  };
}

export function applyEndSession(
  profile: Profile,
  now = Date.now(),
  quietHours = false,
): Profile {
  const inPerson = profile.sessionType && profile.sessionType !== "content";
  const bufferUntil = inPerson ? now + profile.bufferMinutes * MIN : null;
  const shiftState: ShiftState = quietHours ? "off" : "on";
  return {
    ...profile,
    shiftState,
    sessionEndedAt: now,
    bufferUntil,
  };
}

export function bufferActive(
  profile: Pick<Profile, "bufferUntil">,
  now = Date.now(),
): boolean {
  return typeof profile.bufferUntil === "number" && profile.bufferUntil > now;
}

/** While in session, refuse “come now.” Later windows are still allowed. */
export function sessionBusyUntil(
  profile: Pick<Profile, "shiftState" | "sessionStartedAt" | "bufferMinutes" | "bufferUntil">,
  now = Date.now(),
): number | null {
  if (profile.shiftState === "session") {
    const started = profile.sessionStartedAt ?? now;
    return Math.max(now, started) + profile.bufferMinutes * MIN;
  }
  if (bufferActive(profile, now)) return profile.bufferUntil;
  return null;
}
