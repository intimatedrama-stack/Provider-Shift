import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isOneRing,
  looksEmpty,
  looksHaggle,
  suggestBucket,
  wrongType,
} from "./triage.ts";

describe("triage", () => {
  it("parks empty hellos", () => {
    assert.equal(looksEmpty("you up"), true);
    assert.equal(looksEmpty("hey"), true);
    assert.equal(looksEmpty("I’m free Thursday after 7, same as last time"), false);
    assert.equal(
      suggestBucket({
        body: "u up?",
        kind: "sms",
        workMode: "both",
        afterHours: false,
        knownPerson: false,
        intakeDone: false,
      }).bucket,
      "parked",
    );
  });

  it("parks haggling and wrong-type texts", () => {
    assert.equal(looksHaggle("what’s your lowest"), true);
    assert.equal(wrongType("can we meet at a hotel", "content"), true);
    assert.equal(wrongType("send a custom video", "meet"), true);
    assert.equal(wrongType("can we meet at a hotel", "meet"), false);
  });

  it("parks one-ring hangups and after-hours", () => {
    assert.equal(isOneRing(1), true);
    assert.equal(isOneRing(45), false);
    assert.equal(
      suggestBucket({
        body: "",
        kind: "missed_call",
        workMode: "meet",
        afterHours: false,
        durationSec: 1,
        knownPerson: true,
        intakeDone: true,
      }).reason,
      "One-ring hangup",
    );
    assert.equal(
      suggestBucket({
        body: "Are you free at 8?",
        kind: "sms",
        workMode: "meet",
        afterHours: true,
        knownPerson: false,
        intakeDone: false,
      }).bucket,
      "parked",
    );
  });

  it("keeps an in-hours missed call in needs you", () => {
    assert.equal(
      suggestBucket({
        body: "",
        kind: "missed_call",
        workMode: "meet",
        afterHours: false,
        durationSec: 18,
        knownPerson: false,
        intakeDone: false,
      }).bucket,
      "needs_you",
    );
  });

  it("promotes a real in-hours text to needs you", () => {
    assert.equal(
      suggestBucket({
        body: "Hi, I filled the form. Thursday 7pm work?",
        kind: "sms",
        workMode: "meet",
        afterHours: false,
        knownPerson: false,
        intakeDone: true,
      }).bucket,
      "needs_you",
    );
  });
});
