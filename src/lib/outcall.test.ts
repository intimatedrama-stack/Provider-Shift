import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { stubProfile } from "./ops-fixtures.ts";
import { armSession, checkDonePinAttempt, needsOutcallSheet, sessionTypesFor } from "./outcall.ts";

describe("outcall kit (opt-in, UI)", () => {
  it("hides incall/outcall/car for content-only", () => {
    assert.deepEqual(sessionTypesFor(stubProfile({ workMode: "content" })), ["content"]);
  });

  it("does not open the outcall sheet until the kit is on", () => {
    const p = stubProfile();
    assert.equal(needsOutcallSheet("outcall", p), false);
    const on = stubProfile({ safetyOutcall: true });
    assert.equal(needsOutcallSheet("outcall", on), true);
    assert.equal(needsOutcallSheet("car", on), false);
    assert.equal(needsOutcallSheet("car", stubProfile({ safetyOutcall: true, safetyCarSameKit: true })), true);
    assert.equal(needsOutcallSheet("incall", on), false);
  });

  it("keeps incall packets empty (no where, no live location)", () => {
    const armed = armSession({
      type: "incall",
      packet: { where: "secret home", durationMin: 60, notes: "x", liveLocation: true },
      profile: stubProfile({ safetyIncallTimer: true }),
    });
    assert.ok(armed);
    assert.equal(armed.packet, null);
  });

  it("wrong PIN retries once, then failsafe, and does not disarm", () => {
    const armed = armSession({
      type: "outcall",
      packet: { where: "Westside", durationMin: 90, notes: "code as usual", liveLocation: false },
      profile: stubProfile({ safetyOutcall: true }),
      now: 1,
    });
    assert.ok(armed);
    const retry = checkDonePinAttempt(armed, false);
    assert.equal(retry.result, "retry");
    assert.equal(retry.safety.armed, true);
    const fail = checkDonePinAttempt(retry.safety, false);
    assert.equal(fail.result, "failsafe");
    assert.equal(fail.safety.armed, true);
    const ok = checkDonePinAttempt(fail.safety, true);
    assert.equal(ok.result, "ok");
    assert.equal(ok.safety.armed, false);
  });
});
