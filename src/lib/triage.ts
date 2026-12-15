import type { Bucket, Thread, WorkMode } from "./types";

const EMPTY = /^(you+\s*up|u\s*up|wyd|hey+|hi+|hello+|yo+|sup)\??$/i;
const HAGGLE =
  /\b(lowest|low ball|lowball|discount|cheaper|cheap|hhr|hh?r\b|special|donate|free|can you do)\b/i;
const MEET =
  /\b(incall|outcall|come over|hotel|car date|meet up|meet tonight|in person|your place|my place)\b/i;
const CONTENT = /\b(onlyfans|of\b|clip|custom video|content only|sext|pic menu|video menu)\b/i;

export function looksEmpty(body: string): boolean {
  const t = body.trim();
  if (t.length === 0) return true;
  return EMPTY.test(t.replace(/[.!]/g, ""));
}

export function looksHaggle(body: string): boolean {
  return HAGGLE.test(body);
}

export function wrongType(body: string, workMode: WorkMode | null): boolean {
  if (workMode === "content" && MEET.test(body)) return true;
  if (workMode === "meet" && CONTENT.test(body)) return true;
  return false;
}

export function isOneRing(durationSec?: number): boolean {
  return typeof durationSec === "number" && durationSec >= 0 && durationSec <= 2;
}

export function suggestBucket(input: {
  body: string;
  kind: "sms" | "missed_call" | "answered_call";
  workMode: WorkMode | null;
  afterHours: boolean;
  durationSec?: number;
  knownPerson: boolean;
  intakeDone: boolean;
}): { bucket: Bucket; reason?: string } {
  if (input.kind === "missed_call" && isOneRing(input.durationSec)) {
    return { bucket: "parked", reason: "One-ring hangup" };
  }
  if (input.afterHours) {
    return { bucket: "parked", reason: "After hours" };
  }
  if (input.kind === "sms") {
    if (looksEmpty(input.body)) return { bucket: "parked", reason: "Empty hello" };
    if (looksHaggle(input.body)) return { bucket: "parked", reason: "Haggling" };
    if (wrongType(input.body, input.workMode)) {
      return {
        bucket: "parked",
        reason: input.workMode === "content" ? "Asked to meet" : "Asked for content",
      };
    }
  }
  if (input.kind === "missed_call" && input.knownPerson) {
    return { bucket: "needs_you" };
  }
  if (input.kind === "sms" && (input.intakeDone || input.body.trim().length >= 12)) {
    return { bucket: "needs_you" };
  }
  if (input.kind === "missed_call") {
    return { bucket: "needs_you" };
  }
  return { bucket: "needs_you" };
}

export function lastActivity(thread: Thread): number {
  return thread.messages.at(-1)?.at ?? 0;
}

export function lastPreview(thread: Thread): string {
  const last = thread.messages.at(-1);
  if (!last) return "No texts yet";
  if (last.kind === "missed_call") return "Missed call";
  if (last.kind === "answered_call") {
    const m = last.durationSec ? Math.max(1, Math.round(last.durationSec / 60)) : 1;
    return `Called, ${m} min`;
  }
  if (last.sentBy === "desk") return `Shift sent: ${last.body}`;
  if (last.kind === "auto_reply") return last.body;
  return last.body;
}

export function displayName(thread: Thread): string {
  return thread.name.trim() || thread.phone;
}

export function parkedWrongTypeReply(workMode: WorkMode | null): string {
  if (workMode === "content") return "I don’t meet. I book from the form I just sent.";
  if (workMode === "meet") return "I don’t sell content. I book from the form I just sent.";
  return "I book from the form I just sent; I don’t chat to book.";
}
