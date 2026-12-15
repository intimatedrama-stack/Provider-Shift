"use client";

import { useState } from "react";
import { parkedWrongTypeReply, useShift } from "@/context/ShiftContext";
import { formatWindow } from "@/lib/format";
import { buildSmsUri } from "@/lib/phone";
import { displayName } from "@/lib/triage";

export function ThreadView() {
  const s = useShift();
  const thread = s.store.threads.find((t) => t.id === s.activeId);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  if (!thread) {
    return (
      <div className="pad">
        <button className="btn ghost" onClick={s.back}>
          Back
        </button>
        <p>That thread is gone.</p>
      </div>
    );
  }

  const p = s.store.profile;
  const transport = s.lineStatus.transport;
  const showHandoff = transport === "sim" || transport === "voip_handoff";
  const hold = s.store.calendar.find((e) => e.threadId === thread.id && e.kind === "hold");
  const intake = `Here’s the short page: ${s.intakeUrl()}`;
  const templates = [
    p.customReplies[0].includes("form") ? intake : p.customReplies[0],
    p.customReplies[1],
    p.customReplies[2],
  ];
  const lastDesk = thread.messages.at(-1)?.sentBy === "desk" && Date.now() - (thread.messages.at(-1)?.at ?? 0) < 60_000;

  const send = (body: string) => {
    const go = () => void s.sendSms(thread.id, body);
    if (p.confirmSend) {
      s.askConfirm(transport === "sim" ? "Open SMS on your SIM?" : "Send this SMS?", body, go);
    } else {
      go();
    }
  };

  const mic = () => {
    const Speech =
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognition }).webkitSpeechRecognition ||
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognition }).SpeechRecognition;
    if (!Speech) {
      s.askConfirm("Voice", "This phone has no voice typing. Type instead.", () => undefined);
      return;
    }
    const rec = new Speech();
    rec.lang = "en-US";
    rec.onresult = (ev: SpeechRecognitionEvent) => {
      const text = ev.results[0]?.[0]?.transcript ?? "";
      setDraft((d) => (d ? `${d} ${text}` : text));
      setListening(false);
    };
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const senderLabel = (sentBy?: string, direction?: string) => {
    if (sentBy === "desk") return "Shift drafted";
    if (sentBy === "auto") return "Auto-reply";
    if (direction === "out") return "You";
    return "Them";
  };

  const callLabel =
    transport === "voip_api" && s.smsMode.voiceBridgeReady && p.callForwardTo?.trim()
      ? "Call (VoIP)"
      : transport === "sim"
        ? "Call (SIM)"
        : "Call";

  const sendLabel =
    transport === "sim"
      ? "Send on SIM"
      : transport === "voip_api"
        ? "Send VoIP"
        : transport === "voip_handoff"
          ? "Copy / SMS"
          : "Send SMS";

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
      <div className="topbar">
        <button className="btn ghost" onClick={s.back}>
          Back
        </button>
        <div>
          <strong>{displayName(thread)}</strong>
          <div className="muted">{thread.phone}</div>
        </div>
        <button className="btn" onClick={() => void s.callNumber(thread.id)}>
          {callLabel}
        </button>
      </div>
      <div className="thread">
        {hold && (
          <p className="muted">
            Hold {formatWindow(hold.startAt, hold.endAt)} is free. Desk did not confirm yet because this is Needs you.
          </p>
        )}
        {thread.messages.map((m) => {
          const isCall = m.kind === "missed_call" || m.kind === "answered_call";
          const smsUri = !isCall && m.direction === "out" ? buildSmsUri(thread.phone, m.body) : null;
          return (
            <div key={m.id} className={`bubble ${isCall ? "meta" : m.direction}`}>
              {!isCall && (
                <div className="muted" style={{ fontSize: "0.78rem", marginBottom: 4 }}>
                  {senderLabel(m.sentBy, m.direction)}
                </div>
              )}
              <div>
                {m.body}
                {m.demo && m.direction === "out" ? " · demo" : ""}
              </div>
              {showHandoff && !isCall && m.direction === "out" && smsUri && (
                <div className="inline-actions">
                  <a className="chip-link" href={smsUri}>
                    {transport === "sim" ? "Send on SIM" : "Open SMS app"}
                  </a>
                  <button
                    type="button"
                    className="chip-link"
                    onClick={() => void navigator.clipboard?.writeText(m.body).catch(() => undefined)}
                  >
                    Copy
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="composer">
        <div className="start-done" style={{ padding: 0 }}>
          {hold && (
            <button className="btn primary" onClick={() => s.confirmSlot(thread.id)}>
              Confirm {formatWindow(hold.startAt, hold.endAt)}
            </button>
          )}
          {thread.deskMuted ? (
            <button className="btn" onClick={() => s.resumeDesk(thread.id)}>
              Assistant back on this thread
            </button>
          ) : (
            <button className="btn primary" onClick={() => s.takeOver(thread.id)}>
              Take over
            </button>
          )}
        </div>
        <div className="replies">
          {templates.map((t) => (
            <button key={t} className="reply" onClick={() => send(t)}>
              {t}
            </button>
          ))}
        </div>
        <textarea className="field" rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="SMS" />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
          <button className="btn" onClick={mic}>
            {listening ? "Listening" : "Mic"}
          </button>
          <button
            className="btn primary"
            onClick={() => {
              send(draft);
              setDraft("");
            }}
            disabled={!draft.trim()}
          >
            {sendLabel}
          </button>
          <button
            className="btn"
            onClick={() =>
              s.askConfirm("Park this person?", parkedWrongTypeReply(p.workMode), () => {
                s.setBucket(thread.id, "parked");
                void s.sendSms(thread.id, parkedWrongTypeReply(p.workMode));
              })
            }
          >
            Park
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <button className="btn" onClick={() => s.setBucket(thread.id, "needs_you")}>
            Needs you
          </button>
          <button className="btn" onClick={() => s.cancelSlot(thread.id)}>
            Free slot
          </button>
        </div>
        {lastDesk && (
          <button className="btn ghost" onClick={() => s.undoLastDeskSend(thread.id)}>
            Undo last Shift send
          </button>
        )}
        <button className="btn ghost" onClick={() => s.patchThread(thread.id, { intakeDone: !thread.intakeDone })}>
          {thread.intakeDone ? "Intake done" : "Mark intake done"}
        </button>
      </div>
    </div>
  );
}

type SpeechRecognition = {
  lang: string;
  start: () => void;
  onresult: ((ev: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
};
type SpeechRecognitionEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
