import { looksEmpty, looksHaggle, wrongType, isOneRing } from "./triage.ts";
import { flagEffects, hasFlag } from "./people.ts";
import type { Bucket, MechanicalPersonState, PersonFlag, WorkMode } from "./types";

export const INBOX_BUCKETS: { id: Bucket; label: string }[] = [
  { id: "needs_you", label: "Needs you" },
  { id: "waiting", label: "Waiting" },
  { id: "booked", label: "On the book" },
  { id: "parked", label: "Parked" },
];

const BOOKING =
  /\b(incall|outcall|available|tonight|today|tomorrow|thursday|friday|saturday|sunday|monday|tuesday|wednesday|hotel|come over|your place|my place|car date|meet|appointment|book|free at|after \d)\b/i;
const RATES_ONLY = /^(what'?s|what is) (your )?(rate|rates|price|prices)\??$/i;
const IOU =
  /\b(i('?ll)? pay (after|later)|pay later|iou|venmo when|cash when (we|'?re)|on credit)\b/i;
const HOSTILE =
  /\b(i know (cops|police|people)|skip (the )?screen|drop screening|threat|kill you|i('?ll) find you)\b/i;

export function bucketLabel(bucket: Bucket): string {
  return INBOX_BUCKETS.find((b) => b.id === bucket)?.label ?? bucket;
}

export function looksBookingShaped(body: string): boolean {
  const t = body.trim();
  if (!t) return false;
  if (RATES_ONLY.test(t)) return false;
  if (looksIou(t) || looksEmpty(t)) return false;
  if (BOOKING.test(t)) return true;
  if (looksHaggle(t)) return false;
  return t.length >= 12;
}

export function looksIou(body: string): boolean {
  const t = body.trim().replace(/[\u2018\u2019]/g, "'");
  if (/^short\.?$/i.test(t)) return true;
  return IOU.test(t);
}

export function looksHostile(body: string): boolean {
  return HOSTILE.test(body);
}

export type DeskClassifyInput = {
  body: string;
  kind: "sms" | "missed_call" | "answered_call";
  workMode: WorkMode | null;
  afterHours: boolean;
  durationSec?: number;
  knownPerson: boolean;
  intakeDone: boolean;
  flags: readonly PersonFlag[];
  unsure?: boolean;
};

export function classifyDesk(input: DeskClassifyInput): { bucket: Bucket; reason?: string } {
  const effects = flagEffects(input.flags);
  const bookingShaped = input.kind === "sms" && looksBookingShaped(input.body);
  const unknownBooking = !input.knownPerson && bookingShaped;

  if (hasFlag(input.flags, "do_not_book")) {
    return { bucket: "parked", reason: "Do-not-book" };
  }
  if (hasFlag(input.flags, "fake_bill")) {
    return { bucket: "parked", reason: "Fake-bill" };
  }
  if (hasFlag(input.flags, "iou") && (looksIou(input.body) || input.kind !== "sms")) {
    return { bucket: "parked", reason: "IOU / pay-later" };
  }
  if (input.unsure) {
    return { bucket: "needs_you", reason: "Unsure" };
  }
  if (effects.neverAutoPark) {
    return { bucket: "needs_you", reason: "High-payer" };
  }
  if (input.kind === "missed_call" && isOneRing(input.durationSec)) {
    return { bucket: "parked", reason: "One-ring hangup" };
  }
  if (input.kind === "sms") {
    if (looksIou(input.body)) return { bucket: "parked", reason: "IOU / pay-later" };
    if (looksHostile(input.body) || hasFlag(input.flags, "pushy")) {
      return { bucket: "parked", reason: "Power-trip" };
    }
    if (hasFlag(input.flags, "haggler") || (looksHaggle(input.body) && !bookingShaped)) {
      return { bucket: "parked", reason: "Haggling" };
    }
    if (looksEmpty(input.body)) return { bucket: "parked", reason: "Empty hello" };
    if (wrongType(input.body, input.workMode)) {
      return {
        bucket: "parked",
        reason: input.workMode === "content" ? "Asked to meet" : "Asked for content",
      };
    }
  }
  if (unknownBooking) {
    return { bucket: "needs_you", reason: "Possible new client" };
  }
  if (input.afterHours && !bookingShaped) {
    return { bucket: "parked", reason: "After hours" };
  }
  return { bucket: "needs_you" };
}

export function bucketAfterProviderReply(current: Bucket): Bucket {
  if (current === "booked") return "booked";
  return "waiting";
}

export function bucketAfterHoldPlaced(): Bucket {
  return "booked";
}

export function mechanicalState(thread: {
  bucket: Bucket;
  intakeDone: boolean;
  tags: readonly PersonFlag[];
  messages: { direction: "in" | "out" }[];
}): MechanicalPersonState {
  if (thread.bucket === "parked") return "parked";
  if (thread.bucket === "booked") return "on_the_book";
  const skipIntake = hasFlag(thread.tags, "regular") || thread.intakeDone;
  const sentOut = thread.messages.some((m) => m.direction === "out");
  if (!skipIntake && sentOut) return "waiting_intake";
  return "new";
}
