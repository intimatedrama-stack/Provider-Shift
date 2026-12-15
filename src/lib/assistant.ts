import { nextFreeWindow } from "./calendar.ts";
import { formatWindow } from "./format.ts";
import { flagEffects } from "./people.ts";
import type { Bucket, CalendarEntry, PersonFlag, Profile, SessionType, Thread } from "./types.ts";

export function intakeSms(intakeUrl: string): string {
  return `Thanks. Adult only. Here is the short form; I book from that, not chat. ${intakeUrl}`;
}

export function parkSms(reason: string | undefined, silence: boolean): string | null {
  if (silence || reason === "Power-trip") return null;
  if (reason === "Do-not-book" || reason === "Fake-bill") {
    return "I don’t book that way. Use the form if we already work together.";
  }
  if (reason === "IOU / pay-later") {
    return "I don’t book on a promise or on credit. Use the form if you still want a time.";
  }
  if (reason === "Haggling") return "I don’t haggle. Rates are on the form.";
  if (reason === "Asked to meet") return "I don’t meet. I book from the form I just sent.";
  if (reason === "Asked for content") return "I don’t sell content. I book from the form I just sent.";
  if (reason === "Empty hello") return "I book from the form; I don’t chat to book.";
  return "I book from the form; I don’t chat to book.";
}

export function laterWindowSms(window: { startAt: number; endAt: number } | null): string {
  if (window) return `I’m with someone. Next opening is ${formatWindow(window.startAt, window.endAt)}.`;
  return "I’m with someone. I’ll text a time when I’m free.";
}

export function offerSms(window: { startAt: number; endAt: number } | null, rateCard: string): string {
  const rates = rateCard.trim() ? ` ${rateCard.trim()}` : "";
  if (!window) return `Next opening is later — I’ll text a time.${rates}`.trim();
  return `I have ${formatWindow(window.startAt, window.endAt)}. Reply yes to hold it.${rates}`.trim();
}

export interface DeskPlan {
  send?: string;
  bucket: Bucket;
}

export function deskPlan(input: {
  bucket: Bucket;
  reason?: string;
  kind: "sms" | "missed_call" | "answered_call";
  profile: Profile;
  thread: Pick<Thread, "tags" | "intakeDone" | "deskMuted" | "name">;
  flags: readonly PersonFlag[];
  intakeUrl: string;
  calendar: CalendarEntry[];
  now?: number;
}): DeskPlan {
  const { profile, bucket, reason } = input;
  if (!profile.deskOn) return { bucket };
  if (input.thread.deskMuted) return { bucket };
  if (input.kind !== "sms") return { bucket };
  if (profile.shiftState === "off") return { bucket };

  const effects = flagEffects(input.flags);

  if (bucket === "parked") {
    return { bucket, send: parkSms(reason, effects.silenceDefault) ?? undefined };
  }

  if (profile.shiftState === "session") {
    const type: SessionType = profile.workMode === "content" ? "content" : "incall";
    const window = nextFreeWindow(60 * 60_000, type, input.calendar, profile, {
      now: input.now ?? Date.now(),
      flags: input.flags,
      city: profile.currentCity || undefined,
    });
    return { bucket: bucket === "booked" ? "booked" : "waiting", send: laterWindowSms(window) };
  }

  const unknown = !input.thread.name && !effects.skipIntake && !input.thread.intakeDone;
  if (unknown && profile.holdFirstUnknown) {
    return { bucket: "needs_you" };
  }

  if (effects.skipIntake || input.thread.intakeDone) {
    const type: SessionType = profile.workMode === "content" ? "content" : "incall";
    const window = nextFreeWindow(60 * 60_000, type, input.calendar, profile, {
      now: input.now ?? Date.now(),
      flags: input.flags,
      city: profile.currentCity || undefined,
    });
    return { bucket: "waiting", send: offerSms(window, profile.rateCard) };
  }

  return { bucket: "waiting", send: intakeSms(input.intakeUrl) };
}
