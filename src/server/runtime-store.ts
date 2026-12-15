import crypto from "crypto";
import fs from "fs";
import path from "path";
import { defaultIntakeQuestions } from "@/lib/defaults";
import type { IntakeSubmission, MsgKind, ShiftState, WorkMode } from "@/lib/types";

export interface DeskRuntimeState {
  shiftState: ShiftState;
  deskOn: boolean;
  workMode: WorkMode | null;
  autoReplyOff: string;
  autoReplySession: string;
  forwardCallsTo: string;
  intakeCode: string;
  intakeQuestions: string[];
  rateCard: string;
  updatedAt: number;
}

export interface ServerInboundItem {
  id: string;
  from: string;
  body: string;
  at: string;
  kind: Extract<MsgKind, "sms" | "missed_call" | "answered_call">;
  durationSec?: number;
  source: "twilio" | "bridge";
}

interface PersistedRuntime {
  desk: DeskRuntimeState;
  inbound: ServerInboundItem[];
  intakeQuestionsByCode: Record<string, string[]>;
  intakeSubmissionsByCode: Record<string, IntakeSubmission[]>;
}

const DEFAULT_STATE_PATH = path.join("/tmp", "shift-runtime-state.json");
const MAX_INBOUND = 200;
const MAX_SUBMISSIONS_PER_CODE = 100;

function defaultDeskState(): DeskRuntimeState {
  return {
    shiftState: "on",
    deskOn: true,
    workMode: "both",
    autoReplyOff: "I’m off right now. I’ll text back when I’m On.",
    autoReplySession: "I’m with someone. I’ll text back after.",
    forwardCallsTo: "",
    intakeCode: "",
    intakeQuestions: defaultIntakeQuestions("both"),
    rateCard: "",
    updatedAt: Date.now(),
  };
}

function createInitialRuntime(): PersistedRuntime {
  return {
    desk: defaultDeskState(),
    inbound: [],
    intakeQuestionsByCode: {},
    intakeSubmissionsByCode: {},
  };
}

let cached: PersistedRuntime | null = null;
let inMemoryBridgeToken = crypto.randomBytes(24).toString("hex");
let stateFilePath = DEFAULT_STATE_PATH;

export function setRuntimeStatePathForTests(filePath: string) {
  stateFilePath = filePath;
  cached = null;
  inMemoryBridgeToken = crypto.randomBytes(24).toString("hex");
}

function loadRuntime(): PersistedRuntime {
  if (cached) return cached;
  try {
    if (fs.existsSync(stateFilePath)) {
      const raw = fs.readFileSync(stateFilePath, "utf-8");
      const parsed = JSON.parse(raw) as Partial<PersistedRuntime>;
      cached = {
        desk: { ...defaultDeskState(), ...(parsed.desk ?? {}) },
        inbound: Array.isArray(parsed.inbound) ? parsed.inbound.slice(-MAX_INBOUND) : [],
        intakeQuestionsByCode: parsed.intakeQuestionsByCode ?? {},
        intakeSubmissionsByCode: parsed.intakeSubmissionsByCode ?? {},
      };
      return cached;
    }
  } catch {
    /* fall back to fresh runtime */
  }
  cached = createInitialRuntime();
  persistRuntime(cached);
  return cached;
}

function persistRuntime(data: PersistedRuntime) {
  try {
    fs.writeFileSync(stateFilePath, JSON.stringify(data), { mode: 0o600 });
  } catch {
    /* ignore read-only tmp errors */
  }
}

export function getBridgeTokenInfo(): { token: string; envManaged: boolean } {
  const envToken = process.env.SHIFT_BRIDGE_TOKEN?.trim() ?? "";
  if (envToken) {
    return { token: envToken, envManaged: true };
  }
  return { token: inMemoryBridgeToken, envManaged: false };
}

export function rotateBridgeToken(): { token: string; envManaged: boolean } {
  const envToken = process.env.SHIFT_BRIDGE_TOKEN?.trim() ?? "";
  if (envToken) {
    return { token: envToken, envManaged: true };
  }
  inMemoryBridgeToken = crypto.randomBytes(24).toString("hex");
  return { token: inMemoryBridgeToken, envManaged: false };
}

export function verifyBridgeToken(candidate: string): boolean {
  const expected = getBridgeTokenInfo().token;
  if (!candidate || !expected) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getDeskState(): DeskRuntimeState {
  return loadRuntime().desk;
}

export function updateDeskState(patch: Partial<DeskRuntimeState>): DeskRuntimeState {
  const rt = loadRuntime();
  rt.desk = {
    ...rt.desk,
    ...patch,
    updatedAt: Date.now(),
  };
  if (rt.desk.intakeCode && Array.isArray(rt.desk.intakeQuestions) && rt.desk.intakeQuestions.length > 0) {
    rt.intakeQuestionsByCode[rt.desk.intakeCode] = rt.desk.intakeQuestions.slice(0, 8);
  }
  persistRuntime(rt);
  return rt.desk;
}

export function enqueueInbound(item: Omit<ServerInboundItem, "id"> & { id?: string }): ServerInboundItem {
  const rt = loadRuntime();
  const id = item.id ?? `in_${crypto.randomBytes(8).toString("hex")}`;
  const existing = rt.inbound.find(
    (x) => x.id === id || (x.from === item.from && x.at === item.at && x.body === item.body && x.kind === item.kind),
  );
  if (existing) return existing;
  const entry: ServerInboundItem = {
    id,
    from: item.from,
    body: item.body,
    at: item.at,
    kind: item.kind,
    durationSec: item.durationSec,
    source: item.source,
  };
  rt.inbound = [...rt.inbound, entry].slice(-MAX_INBOUND);
  persistRuntime(rt);
  return entry;
}

export function listInboundSince(sinceIso?: string): ServerInboundItem[] {
  const rt = loadRuntime();
  const sinceMs = sinceIso ? Date.parse(sinceIso) : Number.NaN;
  const items = Number.isFinite(sinceMs)
    ? rt.inbound.filter((item) => Date.parse(item.at) > sinceMs)
    : rt.inbound;
  return [...items].sort((a, b) => a.at.localeCompare(b.at));
}

export function getIntakeQuestionsForCode(code: string): string[] {
  const rt = loadRuntime();
  const saved = rt.intakeQuestionsByCode[code];
  if (saved && saved.length > 0) return saved;
  if (rt.desk.intakeCode === code && rt.desk.intakeQuestions.length > 0) {
    return rt.desk.intakeQuestions;
  }
  return defaultIntakeQuestions("both");
}

export function addIntakeSubmission(code: string, answers: string[]): IntakeSubmission {
  const rt = loadRuntime();
  const entry: IntakeSubmission = {
    code,
    at: Date.now(),
    answers: answers.slice(0, 8),
  };
  const prev = rt.intakeSubmissionsByCode[code] ?? [];
  rt.intakeSubmissionsByCode[code] = [...prev, entry].slice(-MAX_SUBMISSIONS_PER_CODE);
  persistRuntime(rt);
  return entry;
}

export function listIntakeSubmissions(code: string, sinceMs = 0): IntakeSubmission[] {
  const rt = loadRuntime();
  const list = rt.intakeSubmissionsByCode[code] ?? [];
  return list.filter((s) => s.at > sinceMs);
}

/** Computes what auto-reply (if any) a webhook should return right now based on Shift's live state. */
export function webhookAutoReplyForState(desk: DeskRuntimeState): string | null {
  if (desk.shiftState === "off") return desk.autoReplyOff.trim() || null;
  if (desk.shiftState === "session") return desk.autoReplySession.trim() || null;
  return null;
}
