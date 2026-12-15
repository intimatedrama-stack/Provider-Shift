import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deskPlan, intakeSms } from "./assistant.ts";
import { classifyDesk } from "./inbox.ts";
import { stubProfile } from "./ops-fixtures.ts";

describe("assistant desk plan", () => {
  it("uses classifyDesk so unknown booking-shaped texts stay Needs you", () => {
    const result = classifyDesk({
      body: "Hi, are you available tonight around 8? Incall.",
      kind: "sms",
      workMode: "meet",
      afterHours: true,
      knownPerson: false,
      intakeDone: false,
      flags: [],
    });
    assert.equal(result.bucket, "needs_you");
  });

  it("sends intake on a new real thread when desk is on", () => {
    const profile = stubProfile({ deskOn: true, shiftState: "on" });
    const plan = deskPlan({
      bucket: "needs_you",
      kind: "sms",
      profile,
      thread: { tags: [], intakeDone: false, deskMuted: false, name: "" },
      flags: [],
      intakeUrl: "https://example.test/intake/abc",
      calendar: [],
    });
    assert.equal(plan.bucket, "waiting");
    assert.equal(plan.send, intakeSms("https://example.test/intake/abc"));
  });

  it("does not send when they took over the thread", () => {
    const profile = stubProfile({ deskOn: true, shiftState: "on" });
    const plan = deskPlan({
      bucket: "needs_you",
      kind: "sms",
      profile,
      thread: { tags: [], intakeDone: false, deskMuted: true, name: "" },
      flags: [],
      intakeUrl: "https://example.test/intake/abc",
      calendar: [],
    });
    assert.equal(plan.send, undefined);
  });

  it("does not chat at 3am when Off", () => {
    const profile = stubProfile({ deskOn: true, shiftState: "off" });
    const plan = deskPlan({
      bucket: "needs_you",
      kind: "sms",
      profile,
      thread: { tags: [], intakeDone: false, deskMuted: false, name: "" },
      flags: [],
      intakeUrl: "https://example.test/intake/abc",
      calendar: [],
    });
    assert.equal(plan.send, undefined);
  });
});
