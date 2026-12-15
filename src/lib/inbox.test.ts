import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bucketAfterHoldPlaced,
  bucketAfterProviderReply,
  bucketLabel,
  classifyDesk,
  looksBookingShaped,
  mechanicalState,
} from "./inbox.ts";

const base = {
  kind: "sms" as const,
  workMode: "meet" as const,
  afterHours: false,
  knownPerson: false,
  intakeDone: false,
  flags: [] as const,
};

describe("inbox buckets", () => {
  it("names the four buckets Needs you / Waiting / On the book / Parked", () => {
    assert.equal(bucketLabel("needs_you"), "Needs you");
    assert.equal(bucketLabel("waiting"), "Waiting");
    assert.equal(bucketLabel("booked"), "On the book");
    assert.equal(bucketLabel("parked"), "Parked");
  });

  it("never auto-parks an unknown booking-shaped text", () => {
    assert.equal(looksBookingShaped("Are you free Thursday after 7 for incall?"), true);
    assert.equal(
      classifyDesk({
        ...base,
        body: "Are you free Thursday after 7 for incall?",
        afterHours: true,
      }).bucket,
      "needs_you",
    );
  });

  it("parks empty hellos, haggling, IOU, and one-ring hangups", () => {
    assert.equal(classifyDesk({ ...base, body: "you up?" }).bucket, "parked");
    assert.equal(classifyDesk({ ...base, body: "what’s your lowest" }).bucket, "parked");
    assert.equal(classifyDesk({ ...base, body: "I'll pay after" }).bucket, "parked");
    assert.equal(
      classifyDesk({
        ...base,
        body: "",
        kind: "missed_call",
        durationSec: 1,
        knownPerson: true,
      }).reason,
      "One-ring hangup",
    );
  });

  it("sends unsure and high-payer to Needs you, not Parked", () => {
    assert.equal(classifyDesk({ ...base, body: "??", unsure: true }).bucket, "needs_you");
    assert.equal(
      classifyDesk({
        ...base,
        body: "you up?",
        knownPerson: true,
        flags: ["high_payer"],
      }).bucket,
      "needs_you",
    );
  });

  it("parks do-not-book and fake-bill even when the text looks like a book", () => {
    const body = "Are you free Thursday after 7 for incall?";
    assert.equal(classifyDesk({ ...base, body, flags: ["do_not_book"], knownPerson: true }).bucket, "parked");
    assert.equal(classifyDesk({ ...base, body, flags: ["fake_bill"], knownPerson: true }).bucket, "parked");
  });

  it("moves a thread to Waiting after a reply and On the book after a hold", () => {
    assert.equal(bucketAfterProviderReply("needs_you"), "waiting");
    assert.equal(bucketAfterProviderReply("booked"), "booked");
    assert.equal(bucketAfterHoldPlaced(), "booked");
  });

  it("tracks mechanical states new / waiting on intake / on the book / parked", () => {
    assert.equal(
      mechanicalState({
        bucket: "needs_you",
        intakeDone: false,
        tags: [],
        messages: [{ direction: "in" }],
      }),
      "new",
    );
    assert.equal(
      mechanicalState({
        bucket: "waiting",
        intakeDone: false,
        tags: [],
        messages: [{ direction: "in" }, { direction: "out" }],
      }),
      "waiting_intake",
    );
    assert.equal(
      mechanicalState({
        bucket: "booked",
        intakeDone: true,
        tags: ["regular"],
        messages: [{ direction: "in" }],
      }),
      "on_the_book",
    );
    assert.equal(
      mechanicalState({
        bucket: "parked",
        intakeDone: false,
        tags: [],
        messages: [{ direction: "in" }],
      }),
      "parked",
    );
  });
});
