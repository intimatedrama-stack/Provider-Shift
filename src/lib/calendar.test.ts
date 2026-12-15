import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cancelEntry,
  evaluateSlot,
  expireHolds,
  nextFreeWindow,
  occupiedRange,
  placeHold,
  confirmHold,
  waitlistEnabled,
  type PlaceInput,
} from "./calendar.ts";
import { stubProfile } from "./ops-fixtures.ts";
import { applyEndSession, applyStartSession } from "./session.ts";
import type { CalendarEntry, Profile } from "./types.ts";

const T0 = Date.parse("2026-12-14T14:00:00Z");
const MIN = 60_000;

function profile(patch: Partial<Profile> = {}) {
  return stubProfile({ hoursPreset: "manual", currentCity: "Austin", ...patch });
}

function slot(patch: Partial<PlaceInput> = {}): PlaceInput {
  return {
    id: "h1",
    threadId: "t1",
    sessionType: "incall",
    startAt: T0 + 2 * 60 * MIN,
    endAt: T0 + 3 * 60 * MIN,
    city: "Austin",
    ...patch,
  };
}

function book(patch: Partial<CalendarEntry> = {}): CalendarEntry {
  return {
    id: "b1",
    threadId: "t0",
    kind: "book",
    sessionType: "incall",
    startAt: T0 + 2 * 60 * MIN,
    endAt: T0 + 3 * 60 * MIN,
    city: "Austin",
    ...patch,
  };
}

describe("calendar holds and buffers", () => {
  it("refuses two people in the same slot", () => {
    const existing = [book()];
    const result = evaluateSlot(slot({ id: "h2", threadId: "t2" }), existing, profile(), { now: T0 });
    assert.deepEqual(result, { ok: false, reason: "collision" });
  });

  it("refuses a book inside the 30-minute in-person buffer", () => {
    const existing = [book()];
    const result = evaluateSlot(
      slot({
        id: "h2",
        threadId: "t2",
        startAt: T0 + 3 * 60 * MIN + 10 * MIN,
        endAt: T0 + 4 * 60 * MIN,
      }),
      existing,
      profile(),
      { now: T0 },
    );
    assert.deepEqual(result, { ok: false, reason: "inside_buffer" });
  });

  it("adds travel buffer around outcall and car, not content", () => {
    const p = profile();
    const out = occupiedRange(
      { sessionType: "outcall", startAt: T0, endAt: T0 + 60 * MIN, travelBufferMinutes: 30 },
      p,
    );
    assert.equal(out.start, T0 - 30 * MIN);
    assert.equal(out.end, T0 + 60 * MIN + 30 * MIN + 30 * MIN);
    const content = occupiedRange({ sessionType: "content", startAt: T0, endAt: T0 + 60 * MIN }, p);
    assert.equal(content.start, T0);
    assert.equal(content.end, T0 + 60 * MIN);
  });

  it("refuses a book in a city they are not in", () => {
    const result = evaluateSlot(slot({ city: "Dallas" }), [], profile({ currentCity: "Austin" }), { now: T0 });
    assert.deepEqual(result, { ok: false, reason: "wrong_city" });
  });

  it("refuses a come-now slot while In session", () => {
    const p = applyStartSession(profile(), "incall", T0);
    const result = evaluateSlot(
      slot({ startAt: T0 + 10 * MIN, endAt: T0 + 70 * MIN }),
      [],
      p,
      { now: T0 + 5 * MIN },
    );
    assert.deepEqual(result, { ok: false, reason: "in_session" });
  });

  it("refuses a slot inside the post-Done buffer", () => {
    const started = applyStartSession(profile(), "incall", T0);
    const done = applyEndSession(started, T0 + 60 * MIN, false);
    const result = evaluateSlot(
      slot({ startAt: T0 + 70 * MIN, endAt: T0 + 130 * MIN }),
      [],
      done,
      { now: T0 + 61 * MIN },
    );
    assert.deepEqual(result, { ok: false, reason: "inside_buffer" });
  });

  it("refuses a book outside On hours unless nights are allowed", () => {
    const evening = slot({
      startAt: Date.parse("2026-12-14T21:00:00Z"),
      endAt: Date.parse("2026-12-14T22:00:00Z"),
    });
    const days = profile({ hoursPreset: "days" });
    assert.deepEqual(evaluateSlot(evening, [], days, { now: T0 }), { ok: false, reason: "outside_hours" });
    assert.equal(evaluateSlot(evening, [], profile({ hoursPreset: "days", allowNights: true }), { now: T0 }).ok, true);
    const midday = slot({
      startAt: Date.parse("2026-12-14T15:00:00Z"),
      endAt: Date.parse("2026-12-14T16:00:00Z"),
    });
    assert.equal(evaluateSlot(midday, [], days, { now: T0 }).ok, true);
  });

  it("places a hold that expires back to free, and confirm turns it into a book", () => {
    const placed = placeHold(slot(), [], profile(), { now: T0 });
    assert.equal(placed.ok, true);
    if (!placed.ok) return;
    assert.equal(placed.entry.kind, "hold");
    assert.equal(placed.entry.holdExpiresAt, T0 + 20 * MIN);
    const expired = expireHolds(placed.calendar, T0 + 21 * MIN);
    assert.equal(expired.length, 0);
    const late = confirmHold(placed.calendar, placed.entry.id, T0 + 21 * MIN);
    assert.deepEqual(late, { ok: false, reason: "hold_expired" });
    const confirmed = confirmHold(placed.calendar, placed.entry.id, T0 + 5 * MIN);
    assert.equal(confirmed.ok, true);
    if (!confirmed.ok) return;
    assert.equal(confirmed.calendar[0]?.kind, "book");
    assert.equal(confirmed.calendar[0]?.holdExpiresAt, undefined);
  });

  it("refuses do-not-book / fake-bill / IOU slots and same-day flake holds", () => {
    assert.equal(evaluateSlot(slot(), [], profile(), { now: T0, flags: ["do_not_book"] }).ok, false);
    assert.equal(evaluateSlot(slot(), [], profile(), { now: T0, flags: ["fake_bill"] }).ok, false);
    assert.equal(evaluateSlot(slot(), [], profile(), { now: T0, flags: ["iou"] }).ok, false);
    assert.deepEqual(evaluateSlot(slot(), [], profile(), { now: T0, flags: ["flake"] }), {
      ok: false,
      reason: "flake_same_day",
    });
  });

  it("keeps a travel leftover on client cancel only if they are already traveling", () => {
    const p = profile();
    const existing = [book({ sessionType: "outcall", startAt: T0 + 60 * MIN, endAt: T0 + 120 * MIN })];
    const traveling = cancelEntry(existing, "b1", { now: T0 + 45 * MIN, alreadyTraveling: true, profile: p });
    assert.ok(traveling.leftover);
    assert.equal(traveling.leftover?.endAt, T0 + 60 * MIN);
    const early = cancelEntry(existing, "b1", { now: T0, alreadyTraveling: false, profile: p });
    assert.equal(early.calendar.length, 0);
  });

  it("leaves waitlist off by default and still finds a later free window", () => {
    const p = profile();
    assert.equal(waitlistEnabled(p), false);
    const existing = [book()];
    const next = nextFreeWindow(60 * MIN, "incall", existing, p, { now: T0, city: "Austin" });
    assert.ok(next);
    const check = evaluateSlot(
      { id: "n1", threadId: "tn", sessionType: "incall", city: "Austin", startAt: next.startAt, endAt: next.endAt },
      existing,
      p,
      { now: T0 },
    );
    assert.equal(check.ok, true);
  });
});
