import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PERSON_FLAGS,
  PEOPLE_ARE_PRIVATE,
  assistantMayWriteFlag,
  flagEffects,
  hasFlag,
  toggleFlag,
} from "./people.ts";

describe("people flags", () => {
  it("ships the private CRM flags from the ops spec", () => {
    assert.equal(PEOPLE_ARE_PRIVATE, true);
    assert.deepEqual([...PERSON_FLAGS].sort(), [
      "do_not_book",
      "fake_bill",
      "flake",
      "haggler",
      "high_payer",
      "iou",
      "no_tip",
      "pushy",
      "regular",
    ]);
  });

  it("never lets the assistant write a flag", () => {
    for (const flag of PERSON_FLAGS) {
      assert.equal(assistantMayWriteFlag(flag), false);
    }
  });

  it("toggles flags on this person only", () => {
    const next = toggleFlag(["regular"], "high_payer");
    assert.equal(hasFlag(next, "high_payer"), true);
    assert.equal(hasFlag(next, "regular"), true);
    assert.deepEqual(toggleFlag(next, "high_payer"), ["regular"]);
  });

  it("high-payer surfaces on Needs you and never auto-parks", () => {
    const e = flagEffects(["high_payer"]);
    assert.equal(e.needsYouPriority, true);
    assert.equal(e.neverAutoPark, true);
    assert.equal(e.autoPark, false);
    assert.equal(e.refuseSlot, false);
  });

  it("no-tip is neutral", () => {
    const e = flagEffects(["no_tip"]);
    assert.deepEqual(e, {
      skipIntake: false,
      refuseSlot: false,
      autoPark: false,
      silenceDefault: false,
      noSameDayHold: false,
      needsYouPriority: false,
      neverAutoPark: false,
    });
  });

  it("regular skips intake; flake blocks same-day holds", () => {
    assert.equal(flagEffects(["regular"]).skipIntake, true);
    assert.equal(flagEffects(["flake"]).noSameDayHold, true);
  });

  it("haggler, IOU, fake-bill, pushy, and do-not-book refuse or park", () => {
    assert.equal(flagEffects(["haggler"]).autoPark, true);
    assert.equal(flagEffects(["iou"]).refuseSlot, true);
    const fake = flagEffects(["fake_bill"]);
    assert.equal(fake.refuseSlot, true);
    assert.equal(fake.silenceDefault, true);
    const pushy = flagEffects(["pushy"]);
    assert.equal(pushy.autoPark, true);
    assert.equal(pushy.silenceDefault, true);
    const hard = flagEffects(["do_not_book"]);
    assert.equal(hard.refuseSlot, true);
    assert.equal(hard.autoPark, true);
  });

  it("high-payer wins over haggler auto-park, but do-not-book still refuses a slot", () => {
    const mixed = flagEffects(["high_payer", "haggler"]);
    assert.equal(mixed.neverAutoPark, true);
    assert.equal(mixed.autoPark, false);
    const blocked = flagEffects(["high_payer", "do_not_book"]);
    assert.equal(blocked.refuseSlot, true);
    assert.equal(blocked.neverAutoPark, true);
    assert.equal(blocked.autoPark, false);
  });
});
