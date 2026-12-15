import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { stubProfile } from "./ops-fixtures.ts";
import {
  applyEndSession,
  applyStartSession,
  bufferActive,
  isInSession,
  sessionBusyUntil,
  workLineSilent,
} from "./session.ts";

const T0 = Date.parse("2026-12-14T20:00:00-08:00");

describe("session Start / Done", () => {
  it("Start puts the work line in session and silent", () => {
    const started = applyStartSession(stubProfile(), "incall", T0);
    assert.equal(started.shiftState, "session");
    assert.equal(started.sessionType, "incall");
    assert.equal(started.sessionStartedAt, T0);
    assert.equal(started.sessionEndedAt, null);
    assert.equal(isInSession(started), true);
    assert.equal(workLineSilent(started), true);
  });

  it("Done returns to On and sets a 30-minute in-person buffer", () => {
    const started = applyStartSession(stubProfile(), "outcall", T0);
    const done = applyEndSession(started, T0 + 60 * 60_000, false);
    assert.equal(done.shiftState, "on");
    assert.equal(done.sessionEndedAt, T0 + 60 * 60_000);
    assert.equal(done.bufferUntil, T0 + 90 * 60_000);
    assert.equal(bufferActive(done, T0 + 70 * 60_000), true);
    assert.equal(bufferActive(done, T0 + 91 * 60_000), false);
  });

  it("Done during quiet hours goes Off", () => {
    const started = applyStartSession(stubProfile(), "incall", T0);
    const done = applyEndSession(started, T0 + 10 * 60_000, true);
    assert.equal(done.shiftState, "off");
    assert.equal(workLineSilent(done), true);
  });

  it("content sessions do not take an in-person buffer", () => {
    const started = applyStartSession(stubProfile(), "content", T0);
    const done = applyEndSession(started, T0 + 30 * 60_000, false);
    assert.equal(done.bufferUntil, null);
    assert.equal(bufferActive(done, T0 + 31 * 60_000), false);
  });

  it("blocks come-now holds while in session", () => {
    const started = applyStartSession(stubProfile(), "incall", T0);
    const busy = sessionBusyUntil(started, T0 + 5 * 60_000);
    assert.ok(busy != null && busy > T0 + 5 * 60_000);
    assert.equal(sessionBusyUntil(stubProfile(), T0), null);
  });
});
