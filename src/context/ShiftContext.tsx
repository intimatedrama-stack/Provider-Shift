"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { deskPlan } from "@/lib/assistant";
import { confirmHold, expireHolds, placeHold } from "@/lib/calendar";
import { CHIP_LABELS, defaultIntakeQuestions, defaultReplies, newProfile } from "@/lib/defaults";
import { defaultAutoReply, hoursLabel, hoursSummary, isQuietNow } from "@/lib/hours";
import { uid } from "@/lib/id";
import { classifyDesk } from "@/lib/inbox";
import {
  armSession,
  checkDonePinAttempt,
  failsafePayload,
  needsOutcallSheet,
  sessionTypesFor,
  startPacketLabel,
} from "@/lib/outcall";
import { toggleFlag as togglePersonFlag } from "@/lib/people";
import { buildSmsUri, buildTelUri, isSimWorkLine, normalizePhone, phonesMatch } from "@/lib/phone";
import { checkPin, hashPin } from "@/lib/pin";
import { sampleCalendar, sampleProfilePatch, sampleThreads, seedDemoIfNeeded } from "@/lib/sample";
import { applyEndSession, applyStartSession } from "@/lib/session";
import { loadStore, saveStore } from "@/lib/storage";
import { lastActivity, parkedWrongTypeReply } from "@/lib/triage";
import type {
  Bucket,
  Chip,
  HoursPreset,
  IntakeSubmission,
  Message,
  OutcallPacket,
  PersonFlag,
  Profile,
  Screen,
  SessionType,
  ShiftState,
  SmsMode,
  Store,
  Thread,
  WorkLine,
  WorkMode,
} from "@/lib/types";

const PIN_SALT = "shift.pin.v1";
const DONE_PIN_SALT = "shift.donepin.v1";
const DEMO_NUMBER = "(555) 014-7438";

type Tab = "inbox" | "today" | "people" | "me";

export interface LineStatus {
  live: boolean;
  transport: "voip_api" | "sim" | "voip_handoff" | "demo";
  label: string;
  number: string;
}

export interface SafetySmsPrompt {
  to: string;
  body: string;
  label: string;
  smsUri: string;
}

type Ctx = {
  store: Store;
  screen: Screen;
  tab: Tab;
  activeId: string | null;
  pendingType: SessionType | null;
  smsMode: SmsMode;
  lineStatus: LineStatus;
  lastSafetySms: SafetySmsPrompt | null;
  toast: string | null;
  confirm: { title: string; body: string; action: () => void } | null;
  setTab: (tab: Tab) => void;
  openThread: (id: string) => void;
  openPerson: (id: string) => void;
  openIntake: () => void;
  openSafety: () => void;
  openWorkLine: () => void;
  back: () => void;
  confirmAge: (ok: boolean) => void;
  setWorkMode: (mode: WorkMode) => void;
  setHours: (preset: HoursPreset) => void;
  toggleChip: (chip: Chip) => void;
  setWorkLine: (line: WorkLine) => void;
  refreshSmsMode: () => Promise<SmsMode | null>;
  skipOnboard: () => void;
  nextOnboard: () => void;
  setPin: (pin: string | null) => Promise<void>;
  unlock: (pin: string) => Promise<boolean>;
  setShiftState: (state: ShiftState) => void;
  setDeskOn: (on: boolean) => void;
  beginStarting: () => void;
  pickSessionType: (type: SessionType) => void;
  confirmOutcallStart: (packet: OutcallPacket) => void;
  skipOutcallSafety: () => void;
  requestDone: (forceOff?: boolean) => void;
  submitDonePin: (pin: string) => Promise<void>;
  startSession: (type: SessionType, packet?: OutcallPacket | null) => void;
  endSession: (forceOff?: boolean) => void;
  sendSms: (threadId: string, body: string, opts?: { kind?: Message["kind"]; sentBy?: Message["sentBy"] }) => Promise<void>;
  startNewThread: (phone: string, body: string, name?: string) => Promise<boolean>;
  logRealInbound: (phone: string, body: string, kind: Message["kind"], durationSec?: number) => boolean;
  callNumber: (threadId: string) => Promise<void>;
  setBucket: (threadId: string, bucket: Bucket) => void;
  confirmSlot: (threadId: string) => void;
  cancelSlot: (threadId: string) => void;
  takeOver: (threadId: string) => void;
  resumeDesk: (threadId: string) => void;
  undoLastDeskSend: (threadId: string) => void;
  toggleFlag: (threadId: string, flag: PersonFlag) => void;
  patchThread: (threadId: string, patch: Partial<Thread>) => void;
  demoInbound: (phone: string, body: string, kind: Message["kind"], durationSec?: number) => void;
  patchProfile: (patch: Partial<Profile>) => void;
  setDonePin: (pin: string | null) => Promise<void>;
  copyWorkNumber: () => Promise<void>;
  clearSafetySms: () => void;
  intakeUrl: () => string;
  sessionWaiters: () => Thread[];
  sessionTypes: () => SessionType[];
  dismissToast: () => void;
  askConfirm: (title: string, body: string, action: () => void) => void;
  closeConfirm: () => void;
  resetDemo: () => void;
  CHIP_LABELS: typeof CHIP_LABELS;
  hoursLabel: typeof hoursLabel;
  hoursSummary: typeof hoursSummary;
};

const ShiftContext = createContext<Ctx | null>(null);

function applyChips(profile: Profile): Profile {
  const next = { ...profile };
  if (profile.chips.includes("bigger_text") || profile.chips.includes("esl")) {
    next.fontScale = "bigger";
  }
  if (profile.chips.includes("kids") || profile.chips.includes("partner") || profile.chips.includes("share_place")) {
    if (profile.workLine === "none") next.workLine = "shift_number";
  }
  if (profile.chips.includes("partner")) next.confirmSend = true;
  if (profile.chips.includes("tour_hotels") && !profile.currentCity) next.currentCity = "Touring";
  return next;
}

function autoReplyFor(profile: Profile): string {
  if (profile.shiftState === "session") return profile.autoReplySession;
  return profile.autoReplyOff;
}

function computeLineStatus(profile: Profile, smsMode: SmsMode): LineStatus {
  if (isSimWorkLine(profile.workLine)) {
    const num = (profile.simNumber || "").trim();
    return {
      live: true,
      transport: "sim",
      number: num,
      label: num ? `Phone SIM · ${num}` : "Phone SIM · device SMS & calls",
    };
  }
  if (smsMode.mode === "live") {
    const num = smsMode.workNumber || profile.twilioFrom || profile.voipNumber || profile.workNumber || "";
    return {
      live: true,
      transport: "voip_api",
      number: num,
      label: smsMode.label,
    };
  }
  if (profile.workLine === "voip") {
    const num = (profile.voipNumber || profile.workNumber || "").trim();
    const prov = (profile.voipProvider || "VoIP").trim();
    return {
      live: Boolean(num),
      transport: "voip_handoff",
      number: num,
      label: num ? `${prov} · ${num}` : `${prov} · enter your VoIP number`,
    };
  }
  if (profile.workLine === "twilio") {
    const num = (profile.twilioFrom || profile.workNumber || "").trim();
    return {
      live: false,
      transport: "voip_handoff",
      number: num,
      label: num ? `Twilio · ${num} (add keys in Secrets)` : "Twilio VoIP · add keys in Secrets",
    };
  }
  return {
    live: false,
    transport: "demo",
    number: profile.workNumber || DEMO_NUMBER,
    label: smsMode.label,
  };
}

function openExternalUri(uri: string) {
  if (typeof document === "undefined") return;
  const a = document.createElement("a");
  a.href = uri;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function ShiftProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<Store>(() => ({
    profile: newProfile(),
    threads: [],
    calendar: [],
    unlocked: true,
  }));
  const [ready, setReady] = useState(false);
  const [modeReady, setModeReady] = useState(false);
  const [screen, setScreen] = useState<Screen>("age");
  const [tab, setTab] = useState<Tab>("inbox");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingType, setPendingType] = useState<SessionType | null>(null);
  const [forceOffAfterPin, setForceOffAfterPin] = useState(false);
  const [smsMode, setSmsMode] = useState<SmsMode>({
    mode: "demo",
    provider: "none",
    workNumber: null,
    voiceBridgeReady: false,
    label: "Demo SMS · connect Phone SIM or VoIP in Me",
  });
  const [lastSafetySms, setLastSafetySms] = useState<SafetySmsPrompt | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Ctx["confirm"]>(null);
  const polled = useRef<string>(new Date(0).toISOString());
  const seenInboundIds = useRef<Set<string>>(new Set());
  const lastIntakeAt = useRef<number>(0);
  const profileRef = useRef(store.profile);
  profileRef.current = store.profile;
  const storeRef = useRef(store);
  storeRef.current = store;

  const lineStatus = useMemo(() => computeLineStatus(store.profile, smsMode), [store.profile, smsMode]);
  const lineStatusRef = useRef(lineStatus);
  lineStatusRef.current = lineStatus;

  useEffect(() => {
    const loaded = loadStore();
    setStore(loaded);
    if (!loaded.profile.ageConfirmed) setScreen("age");
    else if (!loaded.profile.onboardingDone) setScreen("onboard");
    else if (loaded.profile.pinHash && !loaded.unlocked) setScreen("pin_lock");
    else setScreen("inbox");
    setTab("inbox");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveStore(store);
  }, [store, ready]);

  const refreshSmsMode = useCallback(async (): Promise<SmsMode | null> => {
    try {
      const r = await fetch("/api/mode", { cache: "no-store" });
      if (!r.ok) return null;
      const mode = (await r.json()) as SmsMode;
      setSmsMode(mode);
      if (mode.mode === "live" && mode.workNumber) {
        setStore((s) => ({
          ...s,
          profile: {
            ...s.profile,
            workNumber: s.profile.workNumber || mode.workNumber || "",
            twilioFrom: mode.provider === "twilio" ? s.profile.twilioFrom || mode.workNumber || "" : s.profile.twilioFrom,
            workLine:
              s.profile.workLine === "none"
                ? mode.provider === "twilio"
                  ? "twilio"
                  : "voip"
                : s.profile.workLine,
          },
        }));
      }
      return mode;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    void refreshSmsMode().finally(() => setModeReady(true));
  }, [refreshSmsMode]);

  useEffect(() => {
    if (!ready || !modeReady) return;
    setStore((s) => seedDemoIfNeeded(s, lineStatus.transport === "demo"));
  }, [ready, modeReady, lineStatus.transport, store.profile.onboardingDone]);

  useEffect(() => {
    if (!ready) return;
    const id = window.setInterval(() => {
      setStore((s) => ({ ...s, calendar: expireHolds(s.calendar, Date.now()) }));
    }, 30_000);
    return () => window.clearInterval(id);
  }, [ready]);

  // Sync live Shift state & custom intake questions to server so Twilio/SIM webhooks and /intake/[code] stay current.
  useEffect(() => {
    if (!ready) return;
    const p = profileRef.current;
    const timer = window.setTimeout(() => {
      void fetch("/api/desk-state", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          shiftState: p.shiftState,
          deskOn: p.deskOn,
          workMode: p.workMode,
          autoReplyOff: p.autoReplyOff,
          autoReplySession: p.autoReplySession,
          forwardCallsTo: p.callForwardTo ?? "",
          intakeCode: p.intakeCode,
          intakeQuestions: p.intakeQuestions,
          rateCard: p.rateCard,
        }),
      }).catch(() => undefined);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    ready,
    store.profile.shiftState,
    store.profile.deskOn,
    store.profile.workMode,
    store.profile.autoReplyOff,
    store.profile.autoReplySession,
    store.profile.callForwardTo,
    store.profile.intakeCode,
    store.profile.intakeQuestions,
    store.profile.rateCard,
  ]);

  const applyIntakeSubmissions = useCallback((code: string, list: IntakeSubmission[]) => {
    if (!list.length) return;
    setStore((s) => {
      let nextThreads = s.threads;
      const existingSubs = s.intakeSubmissions ?? [];
      const added: IntakeSubmission[] = [];
      for (const sub of list) {
        if (existingSubs.some((x) => x.at === sub.at)) continue;
        const answers = sub.answers ?? [];
        const name = answers[0]?.trim() ?? "";
        const note = answers.filter(Boolean).join(" · ");
        const waiting = nextThreads.find((t) => !t.intakeDone);
        if (waiting) {
          nextThreads = nextThreads.map((t) =>
            t.id === waiting.id
              ? {
                  ...t,
                  intakeDone: true,
                  name: t.name || name,
                  notes: t.notes || note,
                  bucket: t.bucket === "parked" ? "needs_you" : t.bucket,
                }
              : t,
          );
        }
        added.push({ code, at: sub.at ?? Date.now(), answers });
        lastIntakeAt.current = Math.max(lastIntakeAt.current, sub.at ?? 0);
      }
      if (!added.length) return s;
      return {
        ...s,
        threads: nextThreads,
        intakeSubmissions: [...existingSubs, ...added],
      };
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const readIntake = () => {
      const code = storeRef.current.profile.intakeCode;
      if (!code || typeof window === "undefined") return;
      try {
        const raw = window.localStorage.getItem(`shift.intake.${code}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { at?: number; answers?: string[] };
          if (parsed.at && Array.isArray(parsed.answers)) {
            applyIntakeSubmissions(code, [{ code, at: parsed.at, answers: parsed.answers }]);
          }
        }
      } catch {
        /* ignore */
      }
      void fetch(`/api/intake/${encodeURIComponent(code)}?submissions=1&since=${lastIntakeAt.current}`, {
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { submissions?: IntakeSubmission[] } | null) => {
          if (data?.submissions?.length) {
            applyIntakeSubmissions(code, data.submissions);
          }
        })
        .catch(() => undefined);
    };
    readIntake();
    const id = window.setInterval(readIntake, 6000);
    return () => window.clearInterval(id);
  }, [ready, store.profile.intakeCode, applyIntakeSubmissions]);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const intakeUrl = useCallback(() => {
    if (typeof window === "undefined") return `/intake/${storeRef.current.profile.intakeCode}`;
    return `${window.location.origin}/intake/${storeRef.current.profile.intakeCode}`;
  }, []);

  const ingest = useCallback(
    (
      prev: Store,
      phone: string,
      body: string,
      kind: Message["kind"],
      opts?: { durationSec?: number; demo?: boolean; name?: string },
    ): Store => {
      const normalized = normalizePhone(phone) || phone.trim();
      const demo = opts?.demo ?? lineStatusRef.current.transport === "demo";
      const afterHours =
        prev.profile.shiftState === "off" ||
        (prev.profile.shiftState === "on" && isQuietNow(prev.profile.hoursPreset));
      const calendar = expireHolds(prev.calendar, Date.now());
      const existing = prev.threads.find((t) => phonesMatch(t.phone, normalized) || t.phone === phone);
      const knownPerson = Boolean(existing && (existing.name || existing.messages.length > 0 || existing.tags.length > 0));
      const suggestion = classifyDesk({
        body,
        kind: kind === "auto_reply" ? "sms" : kind,
        workMode: prev.profile.workMode,
        afterHours,
        durationSec: opts?.durationSec,
        knownPerson,
        intakeDone: existing?.intakeDone ?? false,
        flags: existing?.tags ?? [],
      });
      const msg: Message = {
        id: uid("m"),
        direction: "in",
        kind,
        body:
          kind === "missed_call"
            ? "Missed call"
            : kind === "answered_call"
              ? `Called${opts?.durationSec ? `, ${Math.max(1, Math.round(opts.durationSec / 60))} min` : ""}`
              : body,
        at: Date.now(),
        durationSec: opts?.durationSec,
        demo,
        sentBy: "them",
      };
      const targetPhone = existing?.phone ?? normalized;
      let threads: Thread[];
      if (existing) {
        threads = prev.threads.map((t) =>
          t.id === existing.id
            ? {
                ...t,
                messages: [...t.messages, msg],
                bucket: t.bucket === "booked" ? "booked" : suggestion.bucket,
                parkedReason: suggestion.reason,
                waitingDuringSession: prev.profile.shiftState === "session" ? true : t.waitingDuringSession,
              }
            : t,
        );
      } else {
        threads = [
          {
            id: uid("t"),
            phone: targetPhone,
            name: opts?.name ?? "",
            bucket: suggestion.bucket,
            messages: [msg],
            intakeDone: false,
            tags: [],
            notes: "",
            parkedReason: suggestion.reason,
            waitingDuringSession: prev.profile.shiftState === "session",
          },
          ...prev.threads,
        ];
      }

      const shouldAuto = (prev.profile.shiftState === "off" || prev.profile.shiftState === "session") && kind === "sms";
      if (shouldAuto) {
        const reply: Message = {
          id: uid("m"),
          direction: "out",
          kind: "auto_reply",
          body: autoReplyFor(prev.profile),
          at: Date.now() + 1,
          demo,
          sentBy: "auto",
        };
        threads = threads.map((t) =>
          phonesMatch(t.phone, targetPhone) || t.phone === targetPhone
            ? {
                ...t,
                messages: [...t.messages, reply],
                bucket: t.bucket === "booked" ? "booked" : suggestion.bucket,
              }
            : t,
        );
      }

      const thread = threads.find((t) => phonesMatch(t.phone, targetPhone) || t.phone === targetPhone);
      if (thread && kind === "sms" && prev.profile.deskOn) {
        const plan = deskPlan({
          bucket: thread.bucket,
          reason: suggestion.reason,
          kind: "sms",
          profile: prev.profile,
          thread,
          flags: thread.tags,
          intakeUrl: intakeUrl(),
          calendar,
        });
        const deskMsg: Message | null = plan.send
          ? {
              id: uid("m"),
              direction: "out",
              kind: "sms",
              body: plan.send,
              at: Date.now() + 2,
              demo,
              sentBy: "desk",
            }
          : null;
        threads = threads.map((t) =>
          t.id === thread.id
            ? {
                ...t,
                messages: deskMsg ? [...t.messages, deskMsg] : t.messages,
                bucket: t.bucket === "booked" ? "booked" : plan.bucket,
              }
            : t,
        );
      }

      const landed = threads.find((t) => phonesMatch(t.phone, targetPhone) || t.phone === targetPhone)?.bucket ?? suggestion.bucket;
      return { ...prev, threads, calendar, lastInboundBucket: landed };
    },
    [intakeUrl],
  );

  // Poll live inbound queue (SIM bridge webhook + VoIP webhooks + Twilio REST) whenever app is onboarded.
  useEffect(() => {
    if (!ready || !store.profile.onboardingDone) return;
    const tick = () => {
      const since = polled.current;
      fetch(`/api/inbound?since=${encodeURIComponent(since)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            data: {
              items?: Array<{
                id?: string;
                from: string;
                body: string;
                at: string;
                kind: Message["kind"];
                durationSec?: number;
              }>;
            } | null,
          ) => {
            const rawItems = data?.items ?? [];
            const freshItems = rawItems.filter((item) => {
              const key = item.id || `${item.from}|${item.at}|${item.body}`;
              if (seenInboundIds.current.has(key)) return false;
              seenInboundIds.current.add(key);
              return true;
            });
            if (!freshItems.length) return;
            polled.current = freshItems.at(-1)?.at ?? new Date().toISOString();
            const profile = profileRef.current;
            const liveVoip = lineStatusRef.current.transport === "voip_api";
            const auto = profile.shiftState === "off" || profile.shiftState === "session";
            setStore((s) => {
              let next = s;
              for (const item of freshItems) {
                next = ingest(next, item.from, item.body, item.kind, {
                  durationSec: item.durationSec,
                  demo: false,
                });
              }
              return next;
            });
            if (liveVoip && auto) {
              const body = autoReplyFor(profile);
              for (const item of freshItems) {
                if (item.kind !== "sms") continue;
                void fetch("/api/sms", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ to: item.from, body }),
                }).catch(() => undefined);
              }
            }
          },
        )
        .catch(() => undefined);
    };
    tick();
    const id = window.setInterval(tick, 6000);
    return () => window.clearInterval(id);
  }, [ingest, ready, store.profile.onboardingDone]);

  const confirmAge = (ok: boolean) => {
    if (!ok) {
      showToast("Shift is for adults only.");
      return;
    }
    setStore((s) => ({ ...s, profile: { ...s.profile, ageConfirmed: true } }));
    setScreen("onboard");
  };

  const setWorkMode = (mode: WorkMode) => {
    setStore((s) => ({
      ...s,
      profile: {
        ...s.profile,
        workMode: mode,
        intakeQuestions: defaultIntakeQuestions(mode),
        customReplies: defaultReplies(mode),
        autoReplySession:
          mode === "content" ? "I’m on a call. I’ll write back after." : "I’m with someone. I’ll text back after.",
      },
    }));
  };

  const setHours = (preset: HoursPreset) => {
    setStore((s) => ({
      ...s,
      profile: { ...s.profile, hoursPreset: preset, autoReplyOff: defaultAutoReply(preset) },
    }));
  };

  const toggleChip = (chip: Chip) => {
    setStore((s) => {
      const chips = s.profile.chips.includes(chip)
        ? s.profile.chips.filter((c) => c !== chip)
        : [...s.profile.chips, chip];
      return { ...s, profile: applyChips({ ...s.profile, chips }) };
    });
  };

  const setWorkLine = (line: WorkLine) => {
    setStore((s) => {
      const workNumber =
        line === "shift_number"
          ? smsMode.workNumber || DEMO_NUMBER
          : line === "twilio"
            ? s.profile.twilioFrom || smsMode.workNumber || ""
            : line === "voip"
              ? s.profile.voipNumber || smsMode.workNumber || ""
              : line === "this_sim" || line === "this_phone"
                ? s.profile.simNumber || "This phone SIM"
                : "";
      return { ...s, profile: { ...s.profile, workLine: line, workNumber } };
    });
  };

  const finishOnboard = (s: Store): Store =>
    seedDemoIfNeeded(
      {
        ...s,
        profile: { ...s.profile, onboardingDone: true, onboardStep: 4 },
      },
      smsMode.mode === "demo" && !isSimWorkLine(s.profile.workLine) && s.profile.workLine !== "voip",
    );

  const nextOnboard = () => {
    setStore((s) => {
      if (s.profile.onboardStep === 1) {
        return { ...s, profile: { ...s.profile, onboardStep: 2, workMode: s.profile.workMode ?? "unsure" } };
      }
      if (s.profile.onboardStep === 2) {
        return { ...s, profile: { ...s.profile, onboardStep: 3, hoursPreset: s.profile.hoursPreset ?? "manual" } };
      }
      if (s.profile.onboardStep === 3) {
        return { ...s, profile: { ...s.profile, onboardStep: 4 } };
      }
      const next = finishOnboard(s);
      setScreen("pin_setup");
      return next;
    });
  };

  const skipOnboard = () => {
    setStore((s) => {
      const next = finishOnboard({
        ...s,
        profile: {
          ...s.profile,
          workMode: s.profile.workMode ?? "unsure",
          hoursPreset: s.profile.hoursPreset ?? "manual",
        },
      });
      setScreen("pin_setup");
      return next;
    });
  };

  const setPin = async (pin: string | null) => {
    const pinHash = pin ? await hashPin(pin, PIN_SALT) : null;
    setStore((s) => ({ ...s, profile: { ...s.profile, pinHash }, unlocked: true }));
    setScreen("inbox");
    setTab("inbox");
  };

  const setDonePin = async (pin: string | null) => {
    const donePinHash = pin ? await hashPin(pin, DONE_PIN_SALT) : null;
    setStore((s) => ({ ...s, profile: { ...s.profile, donePinHash } }));
    showToast(pin ? "I’m-done PIN saved on this phone" : "I’m-done PIN cleared");
  };

  const unlock = async (pin: string) => {
    const hash = store.profile.pinHash;
    if (!hash) {
      setStore((s) => ({ ...s, unlocked: true }));
      setScreen("inbox");
      return true;
    }
    const ok = await checkPin(pin, PIN_SALT, hash);
    if (ok) {
      setStore((s) => ({ ...s, unlocked: true }));
      setScreen("inbox");
    }
    return ok;
  };

  const dispatchSafetySms = (body: string, label: string) => {
    const p = profileRef.current;
    const to = p.trustedPhone.trim();
    if (!to) return;
    if (lineStatusRef.current.transport === "voip_api") {
      void fetch("/api/sms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to, body }),
      }).catch(() => undefined);
      setLastSafetySms(null);
      return;
    }
    const uri = buildSmsUri(to, body);
    if (uri) {
      setLastSafetySms({ to, body, label, smsUri: uri });
    }
  };

  const sessionTypes = () => sessionTypesFor(store.profile);

  const startSession = (type: SessionType, packet: OutcallPacket | null = null) => {
    const safety = armSession({ type, packet, profile: storeRef.current.profile });
    setStore((s) => {
      const log = safety
        ? [...(s.contactLog ?? []), { at: Date.now(), kind: "start" as const, label: startPacketLabel(packet, s.profile.trustedName) }]
        : s.contactLog;
      return {
        ...s,
        contactLog: log,
        profile: { ...applyStartSession(s.profile, type), sessionSafety: safety },
      };
    });
    if (safety) {
      const p = storeRef.current.profile;
      const packetNote = packet
        ? `${p.startMsg} (${packet.where ? `${packet.where}, ` : ""}${packet.durationMin}m${packet.notes ? ` · ${packet.notes}` : ""})`
        : p.startMsg;
      dispatchSafetySms(packetNote, "Start check-in");
      showToast("Timer on");
    }
    setScreen("today");
    setTab("today");
    setPendingType(null);
  };

  const beginStarting = () => {
    const types = sessionTypesFor(storeRef.current.profile);
    if (types.length === 1 && !needsOutcallSheet(types[0], storeRef.current.profile)) {
      startSession(types[0]);
      return;
    }
    setPendingType(null);
    setScreen("start_pick");
  };

  const pickSessionType = (type: SessionType) => {
    setPendingType(type);
    if (needsOutcallSheet(type, storeRef.current.profile)) {
      setScreen("outcall");
      return;
    }
    startSession(type);
  };

  const confirmOutcallStart = (packet: OutcallPacket) => {
    startSession(pendingType ?? "outcall", packet);
  };

  const skipOutcallSafety = () => {
    startSession(pendingType ?? "car", null);
  };

  const finishEnd = (forceOff = false) => {
    const p = storeRef.current.profile;
    const wasArmed = Boolean(p.sessionSafety?.armed);
    const quiet = forceOff || isQuietNow(p.hoursPreset);
    setStore((s) => ({
      ...s,
      profile: { ...applyEndSession(s.profile, Date.now(), quiet), sessionSafety: null },
    }));
    if (wasArmed) {
      dispatchSafetySms(p.doneMsg, "I’m done check-in");
    }
    setScreen("aftercare");
    setForceOffAfterPin(false);
  };

  const requestDone = (forceOff = false) => {
    const safety = storeRef.current.profile.sessionSafety;
    if (storeRef.current.profile.shiftState !== "session") {
      showToast("Not in session");
      return;
    }
    if (safety?.armed && storeRef.current.profile.donePinHash) {
      setForceOffAfterPin(forceOff);
      setScreen("done_pin");
      return;
    }
    finishEnd(forceOff);
  };

  const submitDonePin = async (pin: string) => {
    const hash = storeRef.current.profile.donePinHash;
    const safety = storeRef.current.profile.sessionSafety;
    if (!hash || !safety) {
      finishEnd(forceOffAfterPin);
      return;
    }
    const ok = await checkPin(pin, DONE_PIN_SALT, hash);
    const next = checkDonePinAttempt(safety, ok);
    setStore((s) => {
      let log = s.contactLog ?? [];
      if (next.result === "failsafe" && !safety.failsafeSent) {
        const payload = failsafePayload(next.safety, s.profile.notDoneMsg);
        log = [...log, { at: Date.now(), kind: "not_done", label: payload.label }];
      }
      if (next.result === "ok") {
        log = [...log, { at: Date.now(), kind: "done", label: "Timer on" }];
      }
      return { ...s, contactLog: log, profile: { ...s.profile, sessionSafety: next.safety } };
    });
    if (next.result === "failsafe" && !safety.failsafeSent) {
      dispatchSafetySms(storeRef.current.profile.notDoneMsg, "Safety alert");
    }
    if (next.result === "ok") {
      finishEnd(forceOffAfterPin);
      return;
    }
    showToast("Wrong PIN");
  };

  const endSession = (forceOff = false) => requestDone(forceOff);

  const setShiftState = (state: ShiftState) => {
    if (store.profile.shiftState === "session" && state !== "session") {
      requestDone(state === "off");
      return;
    }
    if (state === "session") {
      beginStarting();
      return;
    }
    setStore((s) => ({
      ...s,
      profile: {
        ...s.profile,
        shiftState: state,
        sessionType: null,
      },
    }));
  };

  const setDeskOn = (on: boolean) => {
    setStore((s) => ({ ...s, profile: { ...s.profile, deskOn: on } }));
  };

  const sendSms = async (
    threadId: string,
    body: string,
    opts?: { kind?: Message["kind"]; sentBy?: Message["sentBy"] },
  ) => {
    const thread = storeRef.current.threads.find((t) => t.id === threadId);
    const text = body.trim();
    if (!thread || !text) return;
    const transport = lineStatusRef.current.transport;

    if (transport === "sim") {
      const smsUri = buildSmsUri(thread.phone, text);
      if (!smsUri) {
        showToast("That phone number does not look valid.");
        return;
      }
      const msg: Message = {
        id: uid("m"),
        direction: "out",
        kind: opts?.kind ?? "sms",
        body: text,
        at: Date.now(),
        demo: false,
        sentBy: opts?.sentBy ?? "you",
      };
      setStore((s) => ({
        ...s,
        threads: s.threads.map((t) =>
          t.id === threadId
            ? { ...t, messages: [...t.messages, msg], bucket: t.bucket === "booked" ? "booked" : "waiting" }
            : t,
        ),
      }));
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        /* ignore clipboard errors */
      }
      openExternalUri(smsUri);
      showToast("Opened your phone’s SMS app on this SIM");
      return;
    }

    if (transport === "voip_handoff") {
      const msg: Message = {
        id: uid("m"),
        direction: "out",
        kind: opts?.kind ?? "sms",
        body: text,
        at: Date.now(),
        demo: false,
        sentBy: opts?.sentBy ?? "you",
      };
      setStore((s) => ({
        ...s,
        threads: s.threads.map((t) =>
          t.id === threadId
            ? { ...t, messages: [...t.messages, msg], bucket: t.bucket === "booked" ? "booked" : "waiting" }
            : t,
        ),
      }));
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        /* ignore */
      }
      showToast("Copied text for your VoIP app (or tap Send on device)");
      return;
    }

    const res = await fetch("/api/sms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to: thread.phone, body: text }),
    });
    const data = (await res.json().catch(() => ({}))) as { demo?: boolean; error?: string };
    if (!res.ok) {
      showToast(data.error || "Could not send.");
      return;
    }
    const msg: Message = {
      id: uid("m"),
      direction: "out",
      kind: opts?.kind ?? "sms",
      body: text,
      at: Date.now(),
      demo: Boolean(data.demo),
      sentBy: opts?.sentBy ?? "you",
    };
    setStore((s) => ({
      ...s,
      threads: s.threads.map((t) =>
        t.id === threadId
          ? { ...t, messages: [...t.messages, msg], bucket: t.bucket === "booked" ? "booked" : "waiting" }
          : t,
      ),
    }));
    showToast(data.demo ? "Demo SMS saved · connect Phone SIM or VoIP in Me" : "SMS sent from VoIP line");
  };

  const startNewThread = async (phone: string, body: string, name?: string): Promise<boolean> => {
    const normalized = normalizePhone(phone);
    const text = body.trim();
    if (!normalized || normalized.replace(/\D/g, "").length < 10) {
      showToast("Enter a valid 10-digit or international phone number.");
      return false;
    }
    if (!text) {
      showToast("Write a message to send.");
      return false;
    }

    const existing = storeRef.current.threads.find((t) => phonesMatch(t.phone, normalized));
    let threadId = existing?.id;
    if (!threadId) {
      threadId = uid("t");
      const created: Thread = {
        id: threadId,
        phone: normalized,
        name: name?.trim() ?? "",
        bucket: "waiting",
        messages: [],
        intakeDone: false,
        tags: [],
        notes: "",
      };
      const nextStore: Store = {
        ...storeRef.current,
        threads: [created, ...storeRef.current.threads],
      };
      storeRef.current = nextStore;
      setStore(nextStore);
    }

    setActiveId(threadId);
    setScreen("thread");
    await sendSms(threadId, text, { sentBy: "you" });
    return true;
  };

  const logRealInbound = (phone: string, body: string, kind: Message["kind"], durationSec?: number): boolean => {
    const normalized = normalizePhone(phone);
    if (!normalized || normalized.replace(/\D/g, "").length < 10) {
      showToast("Enter a valid sender phone number.");
      return false;
    }
    if (kind === "sms" && !body.trim()) {
      showToast("Paste or type the incoming text.");
      return false;
    }
    setStore((s) => ingest(s, normalized, body.trim(), kind, { durationSec, demo: false }));
    showToast(kind === "missed_call" ? "Missed call logged & sorted" : "Incoming text logged & sorted");
    setScreen("inbox");
    setTab("inbox");
    return true;
  };

  const callNumber = async (threadId: string) => {
    const thread = storeRef.current.threads.find((t) => t.id === threadId);
    if (!thread) return;
    const p = storeRef.current.profile;
    const transport = lineStatusRef.current.transport;

    if (transport === "voip_api" && smsMode.voiceBridgeReady && p.callForwardTo?.trim()) {
      const res = await fetch("/api/calls", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: thread.phone, callbackTo: p.callForwardTo }),
      });
      const data = (await res.json().catch(() => ({}))) as { bridged?: boolean; tel?: string; error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not start VoIP call.");
        return;
      }
      const msg: Message = {
        id: uid("m"),
        direction: "out",
        kind: "answered_call",
        body: data.bridged ? "Bridged call via VoIP work line" : "Called from work line",
        at: Date.now(),
        demo: false,
        sentBy: "you",
      };
      setStore((s) => ({
        ...s,
        threads: s.threads.map((t) => (t.id === threadId ? { ...t, messages: [...t.messages, msg] } : t)),
      }));
      if (data.bridged) {
        showToast("Calling your phone to connect via VoIP");
      } else if (data.tel) {
        openExternalUri(data.tel);
      }
      return;
    }

    const tel = buildTelUri(thread.phone);
    if (!tel) {
      showToast("That phone number does not look valid.");
      return;
    }
    const msg: Message = {
      id: uid("m"),
      direction: "out",
      kind: "answered_call",
      body: transport === "sim" ? "Called on phone SIM" : "Called from device",
      at: Date.now(),
      demo: transport === "demo",
      sentBy: "you",
    };
    setStore((s) => ({
      ...s,
      threads: s.threads.map((t) => (t.id === threadId ? { ...t, messages: [...t.messages, msg] } : t)),
    }));
    openExternalUri(tel);
  };

  const setBucket = (threadId: string, bucket: Bucket) => {
    setStore((s) => ({
      ...s,
      threads: s.threads.map((t) =>
        t.id === threadId ? { ...t, bucket, parkedReason: bucket === "parked" ? t.parkedReason : undefined } : t,
      ),
    }));
  };

  const confirmSlot = (threadId: string) => {
    const s = storeRef.current;
    const hold = s.calendar.find((e) => e.threadId === threadId && e.kind === "hold");
    if (!hold) {
      const thread = s.threads.find((t) => t.id === threadId);
      const startAt = Date.now() + 2 * 60 * 60_000;
      const placed = placeHold(
        {
          id: uid("cal"),
          threadId,
          sessionType: "incall",
          startAt,
          endAt: startAt + 60 * 60_000,
          city: s.profile.currentCity || undefined,
        },
        s.calendar,
        s.profile,
        { now: Date.now(), flags: thread?.tags },
      );
      if (!placed.ok) {
        showToast("Could not hold that window.");
        return;
      }
      const confirmed = confirmHold(placed.calendar, placed.entry.id, Date.now());
      if (!confirmed.ok) {
        showToast("Hold expired.");
        return;
      }
      setStore((prev) => ({
        ...prev,
        calendar: confirmed.calendar,
        threads: prev.threads.map((t) => (t.id === threadId ? { ...t, bucket: "booked" } : t)),
      }));
      return;
    }
    const confirmed = confirmHold(s.calendar, hold.id, Date.now());
    if (!confirmed.ok) {
      showToast("Hold expired.");
      return;
    }
    setStore((prev) => ({
      ...prev,
      calendar: confirmed.calendar,
      threads: prev.threads.map((t) => (t.id === threadId ? { ...t, bucket: "booked" } : t)),
    }));
    void sendSms(threadId, "Confirmed. See you then.", { sentBy: "you" });
  };

  const cancelSlot = (threadId: string) => {
    setStore((s) => ({
      ...s,
      calendar: s.calendar.filter((e) => e.threadId !== threadId),
      threads: s.threads.map((t) =>
        t.id === threadId ? { ...t, bucket: t.bucket === "booked" ? "waiting" : t.bucket } : t,
      ),
    }));
  };

  const takeOver = (threadId: string) => {
    setStore((s) => ({
      ...s,
      threads: s.threads.map((t) => (t.id === threadId ? { ...t, deskMuted: true } : t)),
    }));
    showToast("You have this thread. Desk is quiet here.");
  };

  const resumeDesk = (threadId: string) => {
    setStore((s) => ({
      ...s,
      threads: s.threads.map((t) => (t.id === threadId ? { ...t, deskMuted: false } : t)),
    }));
    showToast("Desk is back on this thread.");
  };

  const undoLastDeskSend = (threadId: string) => {
    setStore((s) => {
      const t = s.threads.find((x) => x.id === threadId);
      const last = t?.messages.at(-1);
      if (!t || !last || last.sentBy !== "desk" || Date.now() - last.at > 60_000) {
        showToast("Too late to undo that SMS.");
        return s;
      }
      return {
        ...s,
        threads: s.threads.map((x) => (x.id === threadId ? { ...x, messages: x.messages.slice(0, -1) } : x)),
      };
    });
  };

  const toggleFlagOn = (threadId: string, flag: PersonFlag) => {
    setStore((s) => ({
      ...s,
      threads: s.threads.map((t) => (t.id === threadId ? { ...t, tags: togglePersonFlag(t.tags, flag) } : t)),
    }));
  };

  const patchThread = (threadId: string, patch: Partial<Thread>) => {
    setStore((s) => ({
      ...s,
      threads: s.threads.map((t) => (t.id === threadId ? { ...t, ...patch } : t)),
    }));
  };

  const demoInbound = (phone: string, body: string, kind: Message["kind"], durationSec?: number) => {
    setStore((s) => ingest(s, phone, body, kind, { durationSec, demo: true }));
    showToast(kind === "missed_call" ? "Demo missed call" : "Demo text received");
    setScreen("inbox");
    setTab("inbox");
  };

  const patchProfile = (patch: Partial<Profile>) => {
    setStore((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  };

  const copyWorkNumber = async () => {
    const n = lineStatusRef.current.number || store.profile.workNumber || smsMode.workNumber || DEMO_NUMBER;
    try {
      await navigator.clipboard.writeText(n);
      showToast("Copied. Paste it in the phone field on your ad.");
    } catch {
      showToast(n);
    }
  };

  const sessionWaiters = () =>
    store.threads.filter((t) => t.waitingDuringSession).sort((a, b) => lastActivity(b) - lastActivity(a));

  const value: Ctx = useMemo(
    () => ({
      store,
      screen,
      tab,
      activeId,
      pendingType,
      smsMode,
      lineStatus,
      lastSafetySms,
      toast,
      confirm,
      setTab: (next) => {
        setTab(next);
        setScreen(next === "inbox" ? "inbox" : next === "today" ? "today" : next === "people" ? "people" : "me");
        setActiveId(null);
      },
      openThread: (id) => {
        setActiveId(id);
        setScreen("thread");
      },
      openPerson: (id) => {
        setActiveId(id);
        setScreen("person");
      },
      openIntake: () => {
        setTab("me");
        setScreen("intake_edit");
      },
      openSafety: () => {
        setTab("me");
        setScreen("me_safety");
      },
      openWorkLine: () => {
        setTab("me");
        setScreen("me_work");
      },
      back: () => {
        if (screen === "thread") setScreen("inbox");
        else if (screen === "person") setScreen("people");
        else if (screen === "aftercare") setScreen("inbox");
        else if (screen === "intake_edit" || screen === "me_safety" || screen === "me_work") setScreen("me");
        else if (screen === "start_pick" || screen === "outcall") setScreen(tab);
        else if (screen === "done_pin") setScreen("today");
        else setScreen(tab);
        setActiveId(null);
      },
      confirmAge,
      setWorkMode,
      setHours,
      toggleChip,
      setWorkLine,
      refreshSmsMode,
      skipOnboard,
      nextOnboard,
      setPin,
      unlock,
      setShiftState,
      setDeskOn,
      beginStarting,
      pickSessionType,
      confirmOutcallStart,
      skipOutcallSafety,
      requestDone,
      submitDonePin,
      startSession,
      endSession,
      sendSms,
      startNewThread,
      logRealInbound,
      callNumber,
      setBucket,
      confirmSlot,
      cancelSlot,
      takeOver,
      resumeDesk,
      undoLastDeskSend,
      toggleFlag: toggleFlagOn,
      patchThread,
      demoInbound,
      patchProfile,
      setDonePin,
      copyWorkNumber,
      clearSafetySms: () => setLastSafetySms(null),
      intakeUrl,
      sessionWaiters,
      sessionTypes,
      dismissToast: () => setToast(null),
      askConfirm: (title, body, action) => setConfirm({ title, body, action }),
      closeConfirm: () => setConfirm(null),
      resetDemo: () => {
        const fresh: Store = {
          profile: { ...newProfile(), ageConfirmed: true, onboardingDone: true, ...sampleProfilePatch() },
          threads: smsMode.mode === "demo" ? sampleThreads() : [],
          calendar: smsMode.mode === "demo" ? sampleCalendar() : [],
          unlocked: true,
          intakeSubmissions: [],
          didSeed: smsMode.mode === "demo",
          contactLog: [],
        };
        setStore(fresh);
        setScreen("inbox");
        setTab("inbox");
        showToast(smsMode.mode === "demo" ? "Sample inbox restored" : "Inbox cleared");
      },
      CHIP_LABELS,
      hoursLabel,
      hoursSummary,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeId, confirm, lastSafetySms, lineStatus, pendingType, screen, smsMode, store, tab, toast],
  );

  if (!ready) {
    return <div className="boot">Opening Shift…</div>;
  }

  return <ShiftContext.Provider value={value}>{children}</ShiftContext.Provider>;
}

export function useShift() {
  const ctx = useContext(ShiftContext);
  if (!ctx) throw new Error("useShift");
  return ctx;
}

export { DEMO_NUMBER, parkedWrongTypeReply };
