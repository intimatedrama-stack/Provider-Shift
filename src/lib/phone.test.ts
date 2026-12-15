import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSmsUri,
  buildTelUri,
  isSimWorkLine,
  isVoipWorkLine,
  normalizePhone,
  parseInboundBridgePayload,
  phonesMatch,
} from "./phone";

test("normalizePhone converts US 10-digit numbers to E.164 and keeps intl numbers", () => {
  assert.equal(normalizePhone("(415) 555-0199"), "+14155550199");
  assert.equal(normalizePhone("1-415-555-0199"), "+14155550199");
  assert.equal(normalizePhone("+44 7700 900123"), "+447700900123");
  assert.equal(normalizePhone("not a phone"), "");
});

test("phonesMatch equates formatted local and E.164 forms", () => {
  assert.equal(phonesMatch("(555) 010-1001", "+15550101001"), true);
  assert.equal(phonesMatch("5550101001", "+1 (555) 010-1001"), true);
  assert.equal(phonesMatch("5550101001", "5550101002"), false);
});

test("buildSmsUri and buildTelUri strip unsafe characters and reject invalid numbers", () => {
  assert.equal(
    buildSmsUri("(415) 555-0199", "On my way!"),
    "sms:+14155550199?body=On%20my%20way!",
  );
  assert.equal(buildTelUri("(415) 555-0199"), "tel:+14155550199");
  assert.equal(buildSmsUri("javascript:alert(1)", "hi"), null);
  assert.equal(buildTelUri("123"), null);
});

test("work line classifiers distinguish SIM and VoIP modes", () => {
  assert.equal(isSimWorkLine("this_sim"), true);
  assert.equal(isSimWorkLine("this_phone"), true);
  assert.equal(isSimWorkLine("twilio"), false);
  assert.equal(isVoipWorkLine("twilio"), true);
  assert.equal(isVoipWorkLine("voip"), true);
  assert.equal(isVoipWorkLine("this_sim"), false);
});

test("parseInboundBridgePayload supports phone forwarders, iOS Shortcuts, and VoIP webhooks", () => {
  const fromTasker = parseInboundBridgePayload({
    sender: "(415) 555-0188",
    message: "Available tonight at 8?",
  });
  assert.ok(fromTasker);
  assert.equal(fromTasker.from, "+14155550188");
  assert.equal(fromTasker.body, "Available tonight at 8?");
  assert.equal(fromTasker.kind, "sms");

  const missed = parseInboundBridgePayload({
    phone: "+14155550177",
    kind: "missed_call",
    durationSec: 12,
  });
  assert.ok(missed);
  assert.equal(missed.kind, "missed_call");
  assert.equal(missed.durationSec, 12);

  const telnyx = parseInboundBridgePayload({
    data: {
      payload: {
        from: { phone_number: "+14155550166" },
        text: "Hi from Telnyx",
      },
    },
  });
  assert.ok(telnyx);
  assert.equal(telnyx.from, "+14155550166");
  assert.equal(telnyx.body, "Hi from Telnyx");

  assert.equal(parseInboundBridgePayload({ sender: "bad", message: "hi" }), null);
  assert.equal(parseInboundBridgePayload({ sender: "+14155550188", message: "" }), null);
});
