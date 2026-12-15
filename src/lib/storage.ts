import { newProfile } from "./defaults";
import type { Store } from "./types";

const KEY = "shift.v1";

export function loadStore(): Store {
  if (typeof window === "undefined") {
    return { profile: newProfile(), threads: [], calendar: [], unlocked: true };
  }
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { profile: newProfile(), threads: [], calendar: [], unlocked: true };
    const parsed = JSON.parse(raw) as Store;
    return {
      profile: { ...newProfile(), ...parsed.profile },
      threads: parsed.threads ?? [],
      calendar: parsed.calendar ?? [],
      unlocked: parsed.profile?.pinHash ? false : true,
      lastInboundBucket: parsed.lastInboundBucket,
      intakeSubmissions: parsed.intakeSubmissions ?? [],
      didSeed: parsed.didSeed,
      contactLog: parsed.contactLog ?? [],
    };
  } catch {
    return { profile: newProfile(), threads: [], calendar: [], unlocked: true };
  }
}

export function saveStore(store: Store): void {
  if (typeof window === "undefined") return;
  const { unlocked: _unlocked, ...rest } = store;
  window.localStorage.setItem(KEY, JSON.stringify(rest));
}

export function clearStore(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEY);
}
