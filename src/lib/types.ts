export type ShiftState = "off" | "on" | "session";
export type WorkMode = "meet" | "content" | "both" | "unsure";
export type HoursPreset = "days" | "evenings" | "nights" | "manual";
/** Inbox buckets. `booked` is the stored id; UI copy is “On the book”. */
export type Bucket = "needs_you" | "waiting" | "booked" | "parked";
export type InboxBucket = Bucket;
export type MechanicalPersonState = "new" | "waiting_intake" | "on_the_book" | "parked";
export type CalendarEntryKind = "hold" | "book";
export type SlotConflict =
  | "collision"
  | "inside_buffer"
  | "in_session"
  | "outside_hours"
  | "wrong_city"
  | "do_not_book"
  | "fake_bill"
  | "iou"
  | "flake_same_day"
  | "hold_expired";
export type WorkLine = "shift_number" | "this_sim" | "this_phone" | "twilio" | "voip" | "none";
export type SentBy = "them" | "you" | "desk" | "auto";
export type FontScale = "large" | "bigger" | "biggest";
export type SessionType = "incall" | "outcall" | "car" | "content";
export type Chip =
  | "kids"
  | "share_place"
  | "partner"
  | "tour_hotels"
  | "no_incall"
  | "car_only"
  | "content_phone"
  | "bigger_text"
  | "esl";
/** Private CRM flags for this provider only. Never a shared list. */
export type PersonFlag =
  | "high_payer"
  | "no_tip"
  | "haggler"
  | "flake"
  | "iou"
  | "fake_bill"
  | "pushy"
  | "regular"
  | "do_not_book";
export type PersonTag = PersonFlag;
export type MsgKind = "sms" | "missed_call" | "answered_call" | "auto_reply";

export type Screen =
  | "age"
  | "onboard"
  | "pin_setup"
  | "pin_lock"
  | "inbox"
  | "thread"
  | "today"
  | "aftercare"
  | "people"
  | "person"
  | "me"
  | "intake_edit"
  | "start_pick"
  | "outcall"
  | "done_pin"
  | "me_safety"
  | "me_work";

export interface Message {
  id: string;
  direction: "in" | "out";
  kind: MsgKind;
  body: string;
  at: number;
  durationSec?: number;
  demo: boolean;
  sentBy?: SentBy;
}

export interface Thread {
  id: string;
  phone: string;
  name: string;
  bucket: Bucket;
  messages: Message[];
  intakeDone: boolean;
  tags: PersonTag[];
  notes: string;
  bookedAt?: number;
  parkedReason?: string;
  waitingDuringSession?: boolean;
  deskMuted?: boolean;
}

export interface Profile {
  ageConfirmed: boolean;
  onboardingDone: boolean;
  onboardStep: 1 | 2 | 3 | 4;
  workMode: WorkMode | null;
  hoursPreset: HoursPreset | null;
  chips: Chip[];
  workLine: WorkLine;
  workNumber: string;
  autoReplyOff: string;
  autoReplySession: string;
  pinHash: string | null;
  fontScale: FontScale;
  confirmSend: boolean;
  shiftState: ShiftState;
  sessionType: SessionType | null;
  sessionStartedAt: number | null;
  sessionEndedAt: number | null;
  bufferMinutes: number;
  bufferUntil: number | null;
  travelBufferMinutes: number;
  holdTimeoutMinutes: number;
  homeCity: string;
  currentCity: string;
  tourWindows: TourWindow[];
  allowNights: boolean;
  waitlistOn: boolean;
  intakeQuestions: string[];
  intakeCode: string;
  customReplies: [string, string, string];
  deskOn: boolean;
  holdFirstUnknown: boolean;
  rateCard: string;
  twilioFrom: string;
  twilioSid: string;
  simNumber?: string;
  voipNumber?: string;
  voipProvider?: string;
  callForwardTo?: string;
  safetyOutcall: boolean;
  safetyCarSameKit: boolean;
  safetyIncallTimer: boolean;
  trustedName: string;
  trustedPhone: string;
  donePinHash: string | null;
  startMsg: string;
  doneMsg: string;
  notDoneMsg: string;
  sessionSafety: SessionSafety | null;
}

export interface OutcallPacket {
  where: string;
  durationMin: number;
  notes: string;
  liveLocation: boolean;
}

export interface SessionSafety {
  armed: boolean;
  type: SessionType;
  packet: OutcallPacket | null;
  trustedName: string;
  startedAt: number;
  endsAt: number;
  pinAttempts: number;
  failsafeSent: boolean;
}

export interface ContactLogItem {
  at: number;
  kind: "start" | "done" | "not_done";
  label: string;
}

export interface TourWindow {
  city: string;
  startAt: number;
  endAt: number;
}

export interface CalendarEntry {
  id: string;
  threadId: string;
  kind: CalendarEntryKind;
  sessionType: SessionType;
  startAt: number;
  endAt: number;
  /** Holds expire if the client never confirms (default 20 minutes). */
  holdExpiresAt?: number;
  city?: string;
  /** Extra occupied minutes before/after for outcall and car. */
  travelBufferMinutes?: number;
}

export interface IntakeSubmission {
  code: string;
  at: number;
  answers: string[];
}

export interface Store {
  profile: Profile;
  threads: Thread[];
  calendar: CalendarEntry[];
  unlocked: boolean;
  lastInboundBucket?: Bucket;
  intakeSubmissions?: IntakeSubmission[];
  didSeed?: boolean;
  contactLog?: ContactLogItem[];
}

export interface SmsMode {
  mode: "demo" | "live";
  provider?: "twilio" | "webhook" | "none";
  workNumber: string | null;
  voiceBridgeReady?: boolean;
  label: string;
}
