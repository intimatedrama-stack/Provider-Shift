import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { stubProfile } from "./ops-fixtures.ts";
import { seedDemoIfNeeded } from "./sample.ts";
import type { Store } from "./types.ts";

function emptyStore(onboardingDone: boolean): Store {
  return {
    profile: stubProfile({ onboardingDone }),
    threads: [],
    calendar: [],
    unlocked: true,
  };
}

describe("seedDemoIfNeeded", () => {
  it("fills sample people and holds after onboarding in demo", () => {
    const next = seedDemoIfNeeded(emptyStore(true), true, Date.parse("2026-12-14T18:00:00-08:00"));
    assert.equal(next.didSeed, true);
    assert.ok(next.threads.some((t) => t.id === "sample_marcus" && t.bucket === "needs_you"));
    assert.ok(next.calendar.some((e) => e.kind === "hold" && e.threadId === "sample_marcus"));
    assert.ok(next.calendar.some((e) => e.kind === "book" && e.threadId === "sample_jay"));
  });

  it("does not seed live SMS or before onboarding", () => {
    assert.equal(seedDemoIfNeeded(emptyStore(true), false).threads.length, 0);
    assert.equal(seedDemoIfNeeded(emptyStore(false), true).threads.length, 0);
  });

  it("does not replace an existing inbox", () => {
    const store: Store = {
      ...emptyStore(true),
      didSeed: true,
      threads: [{ id: "real", phone: "1", name: "", bucket: "waiting", intakeDone: false, tags: [], notes: "", messages: [] }],
    };
    const next = seedDemoIfNeeded(store, true);
    assert.equal(next.threads[0]?.id, "real");
  });
});
