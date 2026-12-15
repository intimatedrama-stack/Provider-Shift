import type { PersonFlag } from "./types";

/** Private to this provider’s account. No shared list, STG sync, or export. */
export const PEOPLE_ARE_PRIVATE = true as const;

export const PERSON_FLAGS: readonly PersonFlag[] = [
  "high_payer",
  "no_tip",
  "haggler",
  "flake",
  "iou",
  "fake_bill",
  "pushy",
  "regular",
  "do_not_book",
];

export const PERSON_FLAG_LABELS: Record<PersonFlag, string> = {
  high_payer: "High-payer",
  no_tip: "No-tip",
  haggler: "Haggler",
  flake: "Flake",
  iou: "IOU / pay-later",
  fake_bill: "Fake-bill",
  pushy: "Pushy",
  regular: "Regular",
  do_not_book: "Do-not-book",
};

export type FlagEffects = {
  skipIntake: boolean;
  refuseSlot: boolean;
  autoPark: boolean;
  silenceDefault: boolean;
  noSameDayHold: boolean;
  needsYouPriority: boolean;
  neverAutoPark: boolean;
};

const EMPTY_EFFECTS: FlagEffects = {
  skipIntake: false,
  refuseSlot: false,
  autoPark: false,
  silenceDefault: false,
  noSameDayHold: false,
  needsYouPriority: false,
  neverAutoPark: false,
};

export function hasFlag(flags: readonly PersonFlag[], flag: PersonFlag): boolean {
  return flags.includes(flag);
}

export function toggleFlag(flags: readonly PersonFlag[], flag: PersonFlag): PersonFlag[] {
  return flags.includes(flag) ? flags.filter((f) => f !== flag) : [...flags, flag];
}

/**
 * The assistant may suggest chips after a session. It never writes flags
 * itself — including fake-bill / pushy from “vibes.”
 */
export function assistantMayWriteFlag(_flag: PersonFlag): false {
  return false;
}

export function flagEffects(flags: readonly PersonFlag[]): FlagEffects {
  const out: FlagEffects = { ...EMPTY_EFFECTS };
  if (hasFlag(flags, "regular")) out.skipIntake = true;
  if (hasFlag(flags, "high_payer")) {
    out.needsYouPriority = true;
    out.neverAutoPark = true;
  }
  if (hasFlag(flags, "haggler")) out.autoPark = true;
  if (hasFlag(flags, "flake")) out.noSameDayHold = true;
  if (hasFlag(flags, "iou")) out.refuseSlot = true;
  if (hasFlag(flags, "fake_bill")) {
    out.refuseSlot = true;
    out.silenceDefault = true;
    out.autoPark = true;
  }
  if (hasFlag(flags, "pushy")) {
    out.autoPark = true;
    out.silenceDefault = true;
  }
  if (hasFlag(flags, "do_not_book")) {
    out.refuseSlot = true;
    out.autoPark = true;
    out.silenceDefault = true;
  }
  if (out.neverAutoPark) out.autoPark = false;
  return out;
}
