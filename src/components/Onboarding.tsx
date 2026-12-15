"use client";

import { CHIP_LABELS } from "@/lib/defaults";
import { isSimWorkLine, normalizePhone } from "@/lib/phone";
import { useShift } from "@/context/ShiftContext";
import type { Chip, HoursPreset, WorkLine, WorkMode } from "@/lib/types";

const MODES: { id: WorkMode; title: string; note: string }[] = [
  { id: "meet", title: "I meet in person", note: "Incall, outcall, or car. No content menu." },
  { id: "content", title: "I only do content", note: "No meet. Meet texts get Parked." },
  { id: "both", title: "Both", note: "Two simple policies, not two products." },
  { id: "unsure", title: "Not sure yet", note: "You can change this later in Me." },
];

const HOURS: { id: HoursPreset; title: string }[] = [
  { id: "days", title: "Days" },
  { id: "evenings", title: "Evenings" },
  { id: "nights", title: "Nights" },
  { id: "manual", title: "I’ll tap On / Off myself" },
];

const CHIPS = Object.keys(CHIP_LABELS) as Chip[];

export function Onboarding() {
  const s = useShift();
  const p = s.store.profile;

  if (p.onboardStep === 1) {
    return (
      <div className="pad">
        <div className="muted">Tap 1 of 4</div>
        <h1 className="hero">How do you work?</h1>
        {MODES.map((m) => (
          <button key={m.id} className={`pick ${p.workMode === m.id ? "is-on" : ""}`} onClick={() => s.setWorkMode(m.id)}>
            {m.title}
            <small>{m.note}</small>
          </button>
        ))}
        <button className="btn primary" onClick={s.nextOnboard} disabled={!p.workMode}>
          Continue
        </button>
        <button className="btn ghost" onClick={s.skipOnboard}>
          Skip
        </button>
      </div>
    );
  }

  if (p.onboardStep === 2) {
    return (
      <div className="pad">
        <div className="muted">Tap 2 of 4</div>
        <h1 className="hero">When are you On?</h1>
        {HOURS.map((h) => (
          <button key={h.id} className={`pick ${p.hoursPreset === h.id ? "is-on" : ""}`} onClick={() => s.setHours(h.id)}>
            {h.title}
            <small>{s.hoursLabel(h.id)}</small>
          </button>
        ))}
        <p className="muted">Optional. These only flip defaults. No names, addresses, or extra numbers.</p>
        <div className="filters" style={{ padding: 0, flexWrap: "wrap" }}>
          {CHIPS.map((c) => (
            <button key={c} className={`chip ${p.chips.includes(c) ? "is-on" : ""}`} onClick={() => s.toggleChip(c)}>
              {CHIP_LABELS[c]}
            </button>
          ))}
        </div>
        <button className="btn primary" onClick={s.nextOnboard} disabled={!p.hoursPreset}>
          Continue
        </button>
        <button className="btn ghost" onClick={s.skipOnboard}>
          Skip
        </button>
      </div>
    );
  }

  if (p.onboardStep === 3) {
    const lines: { id: WorkLine; title: string; note: string }[] = [
      {
        id: "this_sim",
        title: "Current phone SIM",
        note: "Use your active SIM or dual-SIM. Sends via phone SMS & native dialer.",
      },
      {
        id: "twilio",
        title: "Twilio VoIP number",
        note:
          s.smsMode.provider === "twilio"
            ? `Connected live (${s.smsMode.workNumber})`
            : "Live two-way VoIP SMS & masked calls. Keys stay in App Secrets.",
      },
      {
        id: "voip",
        title: "Other VoIP number",
        note: "Google Voice, OpenPhone, TextNow, Sideline, Telnyx, or VoIP.ms.",
      },
      {
        id: "this_phone",
        title: "Use texts on this phone",
        note: "One-number personal + work path on this SIM.",
      },
    ];
    return (
      <div className="pad">
        <div className="muted">Tap 3 of 4</div>
        <h1 className="hero">Phone SIM or VoIP line</h1>
        <p className="muted">Use your current phone SIM or plug in your VoIP number. Change anytime in Me.</p>
        {lines.map((l) => (
          <button key={l.id} className={`pick ${p.workLine === l.id ? "is-on" : ""}`} onClick={() => s.setWorkLine(l.id)}>
            {l.title}
            <small>{l.note}</small>
          </button>
        ))}
        {isSimWorkLine(p.workLine) && (
          <>
            <label className="muted" htmlFor="onboard-sim-number">
              Your phone SIM number (optional — for Copy onto the ad)
            </label>
            <input
              id="onboard-sim-number"
              className="field"
              type="tel"
              value={p.simNumber ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                s.patchProfile({ simNumber: val, workNumber: normalizePhone(val) || val });
              }}
              placeholder="+1 (555) 014-7438"
            />
          </>
        )}
        {p.workLine === "twilio" && (
          <>
            <label className="muted" htmlFor="onboard-twilio-number">
              Twilio VoIP number
            </label>
            <input
              id="onboard-twilio-number"
              className="field"
              type="tel"
              value={p.twilioFrom}
              onChange={(e) => s.patchProfile({ twilioFrom: e.target.value, workNumber: e.target.value })}
              placeholder="+1… (From number on the ad)"
            />
          </>
        )}
        {p.workLine === "voip" && (
          <>
            <label className="muted" htmlFor="onboard-voip-provider">
              VoIP provider
            </label>
            <input
              id="onboard-voip-provider"
              className="field"
              value={p.voipProvider ?? ""}
              onChange={(e) => s.patchProfile({ voipProvider: e.target.value })}
              placeholder="Google Voice, OpenPhone, TextNow…"
            />
            <label className="muted" htmlFor="onboard-voip-number">
              Your VoIP number
            </label>
            <input
              id="onboard-voip-number"
              className="field"
              type="tel"
              value={p.voipNumber ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                s.patchProfile({ voipNumber: val, workNumber: normalizePhone(val) || val });
              }}
              placeholder="+1 (555) 014-7438"
            />
          </>
        )}
        <button className="btn primary" onClick={s.nextOnboard}>
          Continue
        </button>
        <button className="btn ghost" onClick={s.skipOnboard}>
          Skip — timer and notes only
        </button>
      </div>
    );
  }

  return (
    <div className="pad">
      <div className="muted">Tap 4 of 4</div>
      <h1 className="hero">Front desk</h1>
      <p className="muted">You can take over any thread. Safety check-in is later, in Me.</p>
      <button className={`pick ${p.deskOn ? "is-on" : ""}`} onClick={() => s.setDeskOn(true)}>
        Let Shift reply and book
        <small>Recommended. Desk sends, then you Take over.</small>
      </button>
      <button className={`pick ${!p.deskOn ? "is-on" : ""}`} onClick={() => s.setDeskOn(false)}>
        I’ll handle texts myself
        <small>Inbox still works. Desk stays off until you flip it.</small>
      </button>
      <button className="btn primary" onClick={s.nextOnboard}>
        Open inbox
      </button>
      <button className="btn ghost" onClick={s.skipOnboard}>
        Skip
      </button>
    </div>
  );
}
