import { uid } from "./id.ts";
import type { CalendarEntry, Message, Profile, Store, Thread } from "./types.ts";

function atToday(hour: number, minute = 0, now = Date.now()): number {
  const d = new Date(now);
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() < now - 30 * 60_000) d.setDate(d.getDate() + 1);
  return d.getTime();
}

function msg(
  direction: Message["direction"],
  body: string,
  at: number,
  extra?: Partial<Message>,
): Message {
  return {
    id: uid("m"),
    direction,
    kind: extra?.kind ?? "sms",
    body,
    at,
    demo: true,
    sentBy: extra?.sentBy ?? (direction === "out" ? "you" : "them"),
    ...extra,
  };
}

export function sampleThreads(now = Date.now()): Thread[] {
  const t = (minsAgo: number) => now - minsAgo * 60_000;

  return [
    {
      id: "sample_marcus",
      phone: "312-555-0172",
      name: "Marcus",
      bucket: "needs_you",
      intakeDone: true,
      tags: [],
      notes: "Intake done. Wants 8pm incall, 1h.",
      messages: [
        msg("in", "Hi, are you available tonight around 8? Incall.", t(40)),
        msg(
          "out",
          "Thanks. Adult only. Here is the short form; I book from that, not chat. [intake]",
          t(38),
          { sentBy: "desk" },
        ),
        msg("in", "Form done. 8pm, 1 hour.", t(20)),
      ],
    },
    {
      id: "sample_jay",
      phone: "312-555-0108",
      name: "Jay",
      bucket: "booked",
      intakeDone: true,
      tags: ["regular", "high_payer"],
      notes: "Easy. Tips. Private note only.",
      messages: [
        msg("in", "Same as last week? 4pm incall, 1h.", t(90)),
        msg("out", "Yes. Confirmed 4:00–5:00. Buffer after.", t(88), { sentBy: "desk" }),
      ],
    },
    {
      id: "sample_wait",
      phone: "312-555-0199",
      name: "",
      bucket: "waiting",
      intakeDone: false,
      tags: [],
      notes: "",
      messages: [
        msg("in", "Are you free this evening? About an hour.", t(55)),
        msg("out", "Thanks. Adult only. Here is the short form; I book from that, not chat. [intake]", t(54), {
          sentBy: "desk",
        }),
      ],
    },
    {
      id: "sample_park",
      phone: "312-555-0110",
      name: "Unknown",
      bucket: "parked",
      intakeDone: false,
      tags: [],
      notes: "",
      parkedReason: "Empty hello",
      messages: [
        msg("in", "you up?", t(120)),
        msg("out", "I book from the form; I don’t chat to book.", t(119), { sentBy: "desk" }),
      ],
    },
    {
      id: "sample_hag",
      phone: "312-555-0144",
      name: "",
      bucket: "parked",
      intakeDone: false,
      tags: ["haggler"],
      notes: "",
      parkedReason: "Haggling",
      messages: [
        msg("in", "what’s your lowest", t(60 * 24 * 2)),
        msg("out", "I don’t haggle. Rates are on the form.", t(60 * 24 * 2 - 1), { sentBy: "desk" }),
      ],
    },
    {
      id: "sample_dnb",
      phone: "312-555-0166",
      name: "Do-not-book",
      bucket: "parked",
      intakeDone: true,
      tags: ["fake_bill", "do_not_book"],
      notes: "Your tag. Not a shared list.",
      parkedReason: "Do-not-book",
      messages: [msg("in", "You around?", t(60 * 24 * 40))],
    },
  ];
}

export function sampleCalendar(now = Date.now()): CalendarEntry[] {
  const jayStart = atToday(16, 0, now);
  const jayEnd = atToday(17, 0, now);
  const marcusStart = atToday(20, 0, now);
  const marcusEnd = atToday(21, 0, now);
  return [
    {
      id: "cal_jay",
      threadId: "sample_jay",
      kind: "book",
      sessionType: "incall",
      startAt: jayStart,
      endAt: jayEnd,
    },
    {
      id: "cal_marcus",
      threadId: "sample_marcus",
      kind: "hold",
      sessionType: "incall",
      startAt: marcusStart,
      endAt: marcusEnd,
    },
  ];
}

export function sampleProfilePatch(): Partial<Profile> {
  return {
    currentCity: "Home city",
    homeCity: "Home city",
    deskOn: true,
    rateCard: "Hour as posted. I don’t haggle.",
  };
}

/** Demo inbox after onboarding when Twilio is unset. Live SMS never gets sample people. */
export function seedDemoIfNeeded(store: Store, demo: boolean, now = Date.now()): Store {
  if (!demo || !store.profile.onboardingDone || store.didSeed || store.threads.length > 0) return store;
  return {
    ...store,
    threads: sampleThreads(now),
    calendar: sampleCalendar(now),
    didSeed: true,
    profile: { ...store.profile, ...sampleProfilePatch() },
  };
}
