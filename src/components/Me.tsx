"use client";

import { useEffect, useState } from "react";
import { useShift } from "@/context/ShiftContext";
import { isSimWorkLine, normalizePhone } from "@/lib/phone";
import { PinPad } from "./PinScreens";
import type { FontScale, WorkLine } from "@/lib/types";

export function Me() {
  const s = useShift();
  const p = s.store.profile;

  if (s.screen === "intake_edit") {
    return (
      <div className="pad">
        <button className="btn ghost" onClick={s.back}>
          Back
        </button>
        <h1 className="hero">Intake page</h1>
        <p className="muted">Short questions. No government ID. Send the link by SMS before a long call.</p>
        {p.intakeQuestions.map((q, i) => (
          <input
            key={i}
            className="field"
            value={q}
            aria-label={`Intake question ${i + 1}`}
            onChange={(e) => {
              const intakeQuestions = [...p.intakeQuestions];
              intakeQuestions[i] = e.target.value;
              s.patchProfile({ intakeQuestions });
            }}
          />
        ))}
        <label className="muted" htmlFor="rate-card-field">
          Rate card the desk may quote
        </label>
        <textarea
          id="rate-card-field"
          className="field"
          rows={3}
          value={p.rateCard}
          onChange={(e) => s.patchProfile({ rateCard: e.target.value })}
        />
        <p className="muted">{s.intakeUrl()}</p>
        <button
          className="btn primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(s.intakeUrl());
            } catch {
              /* ignore */
            }
          }}
        >
          Copy link
        </button>
        <a className="btn" href={s.intakeUrl()} style={{ display: "grid", placeItems: "center", textDecoration: "none" }}>
          Preview
        </a>
      </div>
    );
  }

  if (s.screen === "me_work") {
    return <WorkLinePanel />;
  }

  if (s.screen === "me_safety") {
    return <SafetyPanel />;
  }

  return (
    <div className="pad">
      <h1 className="hero">Me</h1>
      <p className="muted">Plugs and rules. Not a dashboard.</p>
      <button className="pick" onClick={s.openWorkLine}>
        Work line (Phone SIM or VoIP)
        <small>{s.lineStatus.label}</small>
      </button>
      <button className={`pick ${p.deskOn ? "is-on" : ""}`} onClick={() => s.setDeskOn(!p.deskOn)}>
        {p.deskOn ? "Assistant on" : "I’ll handle texts myself"}
        <small>Desk sends, then you Take over. Never deletes the book.</small>
      </button>
      <button className="pick" onClick={s.openIntake}>
        Intake page + rate card
        <small>What the desk may send and quote. No ID photos.</small>
      </button>
      <p className="muted">{s.hoursLabel(p.hoursPreset)}</p>
      <div className="filters" style={{ padding: 0, flexWrap: "wrap" }}>
        {(["days", "evenings", "nights", "manual"] as const).map((h) => (
          <button key={h} className={`chip ${p.hoursPreset === h ? "is-on" : ""}`} onClick={() => s.setHours(h)}>
            {h === "manual" ? "I tap On/Off" : h === "days" ? "Days" : h === "evenings" ? "Evenings" : "Nights"}
          </button>
        ))}
      </div>
      <label className="muted" htmlFor="auto-reply-off">
        Off auto-reply
      </label>
      <textarea
        id="auto-reply-off"
        className="field"
        rows={3}
        value={p.autoReplyOff}
        onChange={(e) => s.patchProfile({ autoReplyOff: e.target.value })}
      />
      <label className="muted" htmlFor="auto-reply-session">
        In-session auto-reply
      </label>
      <textarea
        id="auto-reply-session"
        className="field"
        rows={3}
        value={p.autoReplySession}
        onChange={(e) => s.patchProfile({ autoReplySession: e.target.value })}
      />
      <button className="pick" onClick={s.openSafety}>
        Safety
        <small>Outcall kit, trusted contact. Off until you choose it. Not a panic tab.</small>
      </button>
      <button
        className={`pick ${p.holdFirstUnknown ? "is-on" : ""}`}
        onClick={() => s.patchProfile({ holdFirstUnknown: !p.holdFirstUnknown })}
      >
        Hold first outbound on unknown numbers
        <small>Me toggle only. Not a second approve-every-draft inbox.</small>
      </button>
      <div className="filters" style={{ padding: 0 }}>
        {(["large", "bigger", "biggest"] as FontScale[]).map((f) => (
          <button key={f} className={`chip ${p.fontScale === f ? "is-on" : ""}`} onClick={() => s.patchProfile({ fontScale: f })}>
            {f}
          </button>
        ))}
      </div>
      <button className={`pick ${p.confirmSend ? "is-on" : ""}`} onClick={() => s.patchProfile({ confirmSend: !p.confirmSend })}>
        Confirm before send
        <small>One extra tap. Harder to fire off the wrong SMS.</small>
      </button>
      <p className="muted">
        Email forwarding is later. Do not change your SkipTheGames login email. We never take that password. No ID
        warehouse. No shared list.
      </p>
      <button className="btn ghost" onClick={s.resetDemo}>
        Restore sample inbox
      </button>
    </div>
  );
}

function WorkLinePanel() {
  const s = useShift();
  const p = s.store.profile;
  const [bridge, setBridge] = useState<{ token: string; envManaged: boolean } | null>(null);
  const [showBridge, setShowBridge] = useState(false);
  const [checking, setChecking] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    fetch("/api/bridge/config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { token: string; envManaged: boolean } | null) => {
        if (data?.token) setBridge(data);
      })
      .catch(() => undefined);
  }, []);

  const copyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      s.askConfirm("Copied", `${label} copied to clipboard.`, () => undefined);
    } catch {
      /* ignore */
    }
  };

  const rotateToken = async () => {
    const res = await fetch("/api/bridge/config", { method: "POST" });
    if (!res.ok) return;
    const data = (await res.json()) as { token: string; envManaged: boolean };
    setBridge(data);
  };

  const lines: { id: WorkLine; title: string; note: string }[] = [
    {
      id: "this_sim",
      title: "Current phone SIM",
      note: "Use your active SIM or dual-SIM directly. Opens native SMS & dialer; optional auto-receive bridge.",
    },
    {
      id: "this_phone",
      title: "One-number phone (SIM)",
      note: "Same phone number for personal + work, with Shift sorting and 1-tap SIM replies.",
    },
    {
      id: "twilio",
      title: "Twilio VoIP number",
      note: "Live two-way VoIP SMS, auto-replies when Off/In session, and masked VoIP calling.",
    },
    {
      id: "voip",
      title: "Other VoIP number",
      note: "Google Voice, OpenPhone, TextNow, Sideline, Telnyx, or VoIP.ms with clipboard/webhook bridge.",
    },
  ];

  const bridgeUrl = origin ? `${origin}/api/bridge/inbound` : "/api/bridge/inbound";
  const twilioSmsUrl = origin ? `${origin}/api/twilio/sms` : "/api/twilio/sms";
  const twilioVoiceUrl = origin ? `${origin}/api/twilio/voice` : "/api/twilio/voice";

  const activeNumber =
    isSimWorkLine(p.workLine)
      ? p.simNumber || p.workNumber
      : p.workLine === "twilio"
        ? s.smsMode.workNumber || p.twilioFrom || p.workNumber
        : p.workLine === "voip"
          ? p.voipNumber || s.smsMode.workNumber || p.workNumber
          : p.workNumber || s.smsMode.workNumber || "";

  return (
    <div className="pad">
      <button className="btn ghost" onClick={s.back}>
        Back
      </button>
      <h1 className="hero">Work line</h1>
      <p className="muted">
        Run Shift with your current phone SIM or any VoIP number. API secrets stay on the server, never in chat.
      </p>

      {lines.map((l) => (
        <button key={l.id} className={`pick ${p.workLine === l.id ? "is-on" : ""}`} onClick={() => s.setWorkLine(l.id)}>
          {l.title}
          <small>{l.note}</small>
        </button>
      ))}

      {isSimWorkLine(p.workLine) && (
        <div className="bridge-box">
          <strong>Current Phone SIM setup</strong>
          <label className="muted" htmlFor="sim-number-input">
            Your SIM phone number (for Copy onto the ad)
          </label>
          <input
            id="sim-number-input"
            className="field"
            type="tel"
            value={p.simNumber ?? ""}
            onChange={(e) => {
              const val = e.target.value;
              const norm = normalizePhone(val) || val;
              s.patchProfile({ simNumber: val, workNumber: norm });
            }}
            placeholder="+1 (555) 014-7438"
          />
          <p className="muted">
            Sending a text logs it in Shift and opens your phone’s native Messages app pre-filled on this SIM. Tapping
            Call dials straight from your SIM.
          </p>
        </div>
      )}

      {p.workLine === "twilio" && (
        <div className="bridge-box">
          <div className="row-top">
            <strong>Twilio VoIP connection</strong>
            <span className={`pill ${s.smsMode.provider === "twilio" ? "is-on" : ""}`}>
              {s.smsMode.provider === "twilio" ? "Connected" : "Needs Secrets"}
            </span>
          </div>
          <label className="muted" htmlFor="twilio-from-input">
            Twilio VoIP number
          </label>
          <input
            id="twilio-from-input"
            className="field"
            type="tel"
            value={p.twilioFrom}
            onChange={(e) => s.patchProfile({ twilioFrom: e.target.value, workNumber: e.target.value })}
            placeholder="+1…"
          />
          <label className="muted" htmlFor="call-forward-input">
            Your phone number for masked calls & call forwarding (optional)
          </label>
          <input
            id="call-forward-input"
            className="field"
            type="tel"
            value={p.callForwardTo ?? ""}
            onChange={(e) => s.patchProfile({ callForwardTo: e.target.value })}
            placeholder="+1… (rings you when On; hides your SIM when calling out)"
          />
          <p className="muted">
            Add <code>TWILIO_ACCOUNT_SID</code>, <code>TWILIO_AUTH_TOKEN</code>, and <code>TWILIO_PHONE_NUMBER</code> in
            App Settings → Secrets, then paste these URLs in your Twilio phone number settings:
          </p>
          <span className="muted">SMS Webhook (POST)</span>
          <div className="code-line">{twilioSmsUrl}</div>
          <button type="button" className="btn" onClick={() => void copyText(twilioSmsUrl, "Twilio SMS Webhook URL")}>
            Copy SMS Webhook URL
          </button>
          <span className="muted">Voice Webhook (POST)</span>
          <div className="code-line">{twilioVoiceUrl}</div>
          <button type="button" className="btn" onClick={() => void copyText(twilioVoiceUrl, "Twilio Voice Webhook URL")}>
            Copy Voice Webhook URL
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={checking}
            onClick={async () => {
              setChecking(true);
              await s.refreshSmsMode();
              setChecking(false);
            }}
          >
            {checking ? "Checking…" : "Check live Twilio connection"}
          </button>
        </div>
      )}

      {p.workLine === "voip" && (
        <div className="bridge-box">
          <strong>Other VoIP number</strong>
          <label className="muted" htmlFor="voip-provider-input">
            VoIP app / carrier
          </label>
          <input
            id="voip-provider-input"
            className="field"
            value={p.voipProvider ?? ""}
            onChange={(e) => s.patchProfile({ voipProvider: e.target.value })}
            placeholder="Google Voice, OpenPhone, TextNow, Sideline, Telnyx…"
          />
          <label className="muted" htmlFor="voip-number-input">
            Your VoIP number
          </label>
          <input
            id="voip-number-input"
            className="field"
            type="tel"
            value={p.voipNumber ?? ""}
            onChange={(e) => {
              const val = e.target.value;
              const norm = normalizePhone(val) || val;
              s.patchProfile({ voipNumber: val, workNumber: norm });
            }}
            placeholder="+1 (555) 014-7438"
          />
          <p className="muted">
            Replies copy automatically for instant paste into your VoIP app, or connect{" "}
            <code>VOIP_OUTBOUND_WEBHOOK_URL</code> in App Secrets for automatic two-way sends.
          </p>
        </div>
      )}

      {(isSimWorkLine(p.workLine) || p.workLine === "voip") && (
        <div className="bridge-box">
          <div className="row-top">
            <strong>Auto-receive incoming texts</strong>
            <button type="button" className="chip" onClick={() => setShowBridge((v) => !v)}>
              {showBridge ? "Hide" : "Setup"}
            </button>
          </div>
          <p className="muted">
            Forward texts from Android (SMS Forwarder / Tasker), iPhone (Shortcuts), or Zapier / VoIP webhooks straight
            into your Shift Inbox.
          </p>
          {showBridge && (
            <>
              <span className="muted">Inbound Webhook URL (POST JSON)</span>
              <div className="code-line">{bridgeUrl}</div>
              <button type="button" className="btn" onClick={() => void copyText(bridgeUrl, "Inbound Bridge URL")}>
                Copy Webhook URL
              </button>
              <span className="muted">
                Authorization Header (Bearer Token){bridge?.envManaged ? " · set via SHIFT_BRIDGE_TOKEN" : ""}
              </span>
              <div className="code-line">{bridge ? `Bearer ${bridge.token}` : "Loading token…"}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={!bridge}
                  onClick={() => bridge && void copyText(bridge.token, "Bridge Token")}
                >
                  Copy token
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={!bridge || bridge.envManaged}
                  onClick={() => void rotateToken()}
                >
                  Rotate token
                </button>
              </div>
              <span className="muted">JSON body format (Android SMS Forwarder / iOS Shortcuts / Zapier)</span>
              <div className="code-line">{`{"from":"+15550101001","body":"Message text","kind":"sms"}`}</div>
              <p className="muted">
                Returns <code>suggestedAutoReply</code> when Shift is Off or In session so your phone automation can
                auto-reply on your SIM.
              </p>
            </>
          )}
        </div>
      )}

      <div className="work-number">{activeNumber || "None yet"}</div>
      <button className="btn primary" onClick={() => void s.copyWorkNumber()}>
        Copy onto the ad
      </button>
    </div>
  );
}

function SafetyPanel() {
  const s = useShift();
  const p = s.store.profile;
  const [pin, setPin] = useState("");
  const [settingPin, setSettingPin] = useState(false);
  return (
    <div className="pad">
      <button className="btn ghost" onClick={s.back}>
        Back
      </button>
      <h1 className="hero">Safety</h1>
      <p className="muted">Opt-in. Default is off. Trusted contact is not a client. Never a Shift map.</p>
      <button
        className={`pick ${p.safetyOutcall ? "is-on" : ""}`}
        onClick={() => s.patchProfile({ safetyOutcall: !p.safetyOutcall })}
      >
        Outcall kit
        <small>Start packet + PIN on Done. Off until you choose it.</small>
      </button>
      <button
        className={`pick ${p.safetyCarSameKit ? "is-on" : ""}`}
        onClick={() => s.patchProfile({ safetyCarSameKit: !p.safetyCarSameKit })}
      >
        Car uses the same kit
        <small>Skippable each start.</small>
      </button>
      <button
        className={`pick ${p.safetyIncallTimer ? "is-on" : ""}`}
        onClick={() => s.patchProfile({ safetyIncallTimer: !p.safetyIncallTimer })}
      >
        Incall timer
        <small>No where-field. No live location.</small>
      </button>
      <label className="muted" htmlFor="trusted-name-input">
        Trusted contact name
      </label>
      <input
        id="trusted-name-input"
        className="field"
        value={p.trustedName}
        onChange={(e) => s.patchProfile({ trustedName: e.target.value })}
      />
      <label className="muted" htmlFor="trusted-phone-input">
        Trusted contact phone
      </label>
      <input
        id="trusted-phone-input"
        className="field"
        type="tel"
        value={p.trustedPhone}
        onChange={(e) => s.patchProfile({ trustedPhone: e.target.value })}
        placeholder="Not a client number"
      />
      <label className="muted">I’m-done PIN (this phone only, not your SkipTheGames password)</label>
      {settingPin ? (
        <PinPad
          value={pin}
          setValue={setPin}
          onFull={(next) => {
            void s.setDonePin(next);
            setSettingPin(false);
            setPin("");
          }}
        />
      ) : (
        <button className="btn" onClick={() => setSettingPin(true)}>
          {p.donePinHash ? "Change I’m-done PIN" : "Set I’m-done PIN"}
        </button>
      )}
    </div>
  );
}
