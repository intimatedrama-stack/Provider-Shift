import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import {
  addIntakeSubmission,
  enqueueInbound,
  getBridgeTokenInfo,
  getDeskState,
  getIntakeQuestionsForCode,
  listInboundSince,
  listIntakeSubmissions,
  rotateBridgeToken,
  setRuntimeStatePathForTests,
  updateDeskState,
  verifyBridgeToken,
  webhookAutoReplyForState,
} from "./runtime-store";

test("runtime-store persists desk state, inbound events, bridge tokens, and intake submissions", () => {
  const tmpFile = path.join(os.tmpdir(), `shift-rt-test-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  setRuntimeStatePathForTests(tmpFile);
  try {
    const info1 = getBridgeTokenInfo();
    assert.ok(info1.token.length >= 16);
    assert.equal(verifyBridgeToken(info1.token), true);
    assert.equal(verifyBridgeToken("wrong-token"), false);

    if (!info1.envManaged) {
      const info2 = rotateBridgeToken();
      assert.notEqual(info2.token, info1.token);
      assert.equal(verifyBridgeToken(info1.token), false);
      assert.equal(verifyBridgeToken(info2.token), true);
    }

    const updated = updateDeskState({
      shiftState: "session",
      autoReplySession: "Busy right now, text back shortly.",
      intakeCode: "abc12345",
      intakeQuestions: ["First name?", "Incall or outcall?"],
    });
    assert.equal(updated.shiftState, "session");
    assert.equal(webhookAutoReplyForState(updated), "Busy right now, text back shortly.");
    assert.equal(webhookAutoReplyForState({ ...updated, shiftState: "on" }), null);

    assert.deepEqual(getIntakeQuestionsForCode("abc12345"), ["First name?", "Incall or outcall?"]);

    const sub = addIntakeSubmission("abc12345", ["Sam", "Incall"]);
    assert.equal(sub.answers[0], "Sam");
    const subs = listIntakeSubmissions("abc12345", 0);
    assert.equal(subs.length, 1);

    const t1 = "2026-12-15T01:00:00.000Z";
    const t2 = "2026-12-15T01:05:00.000Z";
    enqueueInbound({ from: "+14155550101", body: "Hello", at: t1, kind: "sms", source: "bridge" });
    enqueueInbound({ from: "+14155550101", body: "Hello", at: t1, kind: "sms", source: "bridge" }); // duplicate
    enqueueInbound({ from: "+14155550102", body: "Tonight at 8?", at: t2, kind: "sms", source: "twilio" });

    assert.equal(listInboundSince().length, 2);
    assert.equal(listInboundSince(t1).length, 1);
    assert.equal(listInboundSince(t1)[0]?.from, "+14155550102");
    assert.equal(getDeskState().shiftState, "session");
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      /* ignore */
    }
  }
});
