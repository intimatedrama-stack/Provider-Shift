import type { OutcallPacket, Profile, SessionSafety, SessionType } from "./types.ts";

export function sessionTypesFor(profile: Pick<Profile, "workMode" | "chips">): SessionType[] {
  const meet = profile.workMode !== "content";
  const types: SessionType[] = [];
  if (meet && !profile.chips.includes("no_incall") && !profile.chips.includes("car_only")) types.push("incall");
  if (meet && !profile.chips.includes("car_only")) types.push("outcall");
  if (meet) types.push("car");
  if (profile.workMode !== "meet") types.push("content");
  if (types.length === 0) types.push("content");
  return types;
}

export function needsOutcallSheet(
  type: SessionType,
  profile: Pick<Profile, "safetyOutcall" | "safetyCarSameKit">,
): boolean {
  if (type === "outcall") return profile.safetyOutcall;
  if (type === "car") return profile.safetyOutcall && profile.safetyCarSameKit;
  return false;
}

export function carCanSkip(type: SessionType): boolean {
  return type === "car";
}

export function armSession(input: {
  type: SessionType;
  packet: OutcallPacket | null;
  profile: Profile;
  now?: number;
}): SessionSafety | null {
  const now = input.now ?? Date.now();
  const kit =
    input.type === "outcall"
      ? input.profile.safetyOutcall
      : input.type === "car"
        ? input.profile.safetyOutcall && input.profile.safetyCarSameKit
        : input.type === "incall"
          ? input.profile.safetyIncallTimer
          : false;
  if (!kit) return null;
  const durationMin = input.packet?.durationMin || 90;
  return {
    armed: true,
    type: input.type,
    packet: input.type === "incall" ? null : input.packet,
    trustedName: input.profile.trustedName || "trusted contact",
    startedAt: now,
    endsAt: now + durationMin * 60_000,
    pinAttempts: 0,
    failsafeSent: false,
  };
}

export type PinResult = "ok" | "retry" | "failsafe";

export function checkDonePinAttempt(safety: SessionSafety, ok: boolean): { safety: SessionSafety; result: PinResult } {
  if (ok) {
    return { safety: { ...safety, armed: false, pinAttempts: 0 }, result: "ok" };
  }
  const attempts = safety.pinAttempts + 1;
  if (attempts <= 1) {
    return { safety: { ...safety, pinAttempts: attempts }, result: "retry" };
  }
  return { safety: { ...safety, pinAttempts: attempts, failsafeSent: true }, result: "failsafe" };
}

export function startPacketLabel(_packet: OutcallPacket | null, _trustedName: string): string {
  return "Timer on";
}

export function failsafePayload(safety: SessionSafety, notDoneMsg: string): { label: string; body: string } {
  const area = safety.packet?.where?.trim() || "";
  const notes = safety.packet?.notes?.trim() || "";
  const mins = safety.packet?.durationMin ? `${safety.packet.durationMin}m` : "";
  const bits = [area, mins, notes].filter(Boolean).join(" · ");
  return {
    label: "Timer on",
    body: `${notDoneMsg}${bits ? ` ${bits}` : ""}`.trim(),
  };
}
