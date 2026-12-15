import { defaultAutoReply } from "./hours";
import { intakeCode } from "./id";
import type { Profile } from "./types";

export function defaultIntakeQuestions(workMode: Profile["workMode"]): string[] {
  if (workMode === "content") {
    return [
      "What should I call you?",
      "What kind of content are you looking for?",
      "Have we talked before?",
      "Anything I should know before I write back?",
    ];
  }
  return [
    "What should I call you?",
    "When are you hoping to meet?",
    "Have we met or talked before?",
    "Anything I should know before we talk?",
  ];
}

export function defaultReplies(workMode: Profile["workMode"]): [string, string, string] {
  if (workMode === "content") {
    return [
      "Here’s my form — send that and I’ll write back.",
      "I don’t meet. Content only.",
      "I book from the form; I don’t chat to book.",
    ];
  }
  return [
    "Text me this form and I’ll call you back.",
    "I answer during my hours. You’re on my list.",
    "I book from the form I just sent; I don’t chat to book.",
  ];
}

export function newProfile(): Profile {
  return {
    ageConfirmed: false,
    onboardingDone: false,
    onboardStep: 1,
    workMode: null,
    hoursPreset: null,
    chips: [],
    workLine: "none",
    workNumber: "",
    autoReplyOff: defaultAutoReply("manual"),
    autoReplySession: "I’m with someone. I’ll text back after.",
    pinHash: null,
    fontScale: "large",
    confirmSend: true,
    shiftState: "off",
    sessionType: null,
    sessionStartedAt: null,
    sessionEndedAt: null,
    bufferMinutes: 30,
    bufferUntil: null,
    travelBufferMinutes: 30,
    holdTimeoutMinutes: 20,
    homeCity: "",
    currentCity: "",
    tourWindows: [],
    allowNights: false,
    waitlistOn: false,
    intakeQuestions: defaultIntakeQuestions("meet"),
    intakeCode: intakeCode(),
    customReplies: defaultReplies("meet"),
    deskOn: true,
    holdFirstUnknown: false,
    rateCard: "Hour as posted. I don’t haggle.",
    twilioFrom: "",
    twilioSid: "",
    simNumber: "",
    voipNumber: "",
    voipProvider: "",
    callForwardTo: "",
    safetyOutcall: false,
    safetyCarSameKit: false,
    safetyIncallTimer: false,
    trustedName: "",
    trustedPhone: "",
    donePinHash: null,
    startMsg: "I’m heading out. If you don’t hear, use the plan we already have.",
    doneMsg: "I’m done.",
    notDoneMsg: "I’m not done. Please use the plan we already have.",
    sessionSafety: null,
  };
}

export const CHIP_LABELS: Record<string, string> = {
  kids: "Kids at home",
  share_place: "I share my place",
  partner: "Partner",
  tour_hotels: "I tour hotels",
  no_incall: "No private incall",
  car_only: "Car only",
  content_phone: "Content from this phone only",
  bigger_text: "Bigger text / voice",
  esl: "English is not my first language",
};
