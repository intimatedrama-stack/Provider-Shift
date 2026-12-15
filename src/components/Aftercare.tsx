"use client";

import { useShift } from "@/context/ShiftContext";
import { PERSON_FLAG_LABELS } from "@/lib/people";
import { displayName, lastPreview } from "@/lib/triage";
import type { PersonFlag } from "@/lib/types";

const SUGGEST: PersonFlag[] = ["high_payer", "flake", "regular", "do_not_book"];

export function Aftercare() {
  const s = useShift();
  const waiting = s.sessionWaiters();
  const looksBook = waiting.filter((t) => t.bucket === "needs_you").length;
  const missed = waiting.filter((t) => t.messages.some((m) => m.kind === "missed_call")).length;
  const lastBooked = s.store.threads.find((t) => t.bucket === "booked");
  return (
    <div className="pad">
      <h1 className="hero">
        {waiting.length} waiting
        {looksBook ? ` — ${looksBook} looks like a book.` : "."}
        {missed ? ` ${missed} missed call.` : ""}
      </h1>
      <p className="muted">Who texted or called while you were busy. Skip the rest.</p>
      {s.lastSafetySms && (
        <div className="safety-banner">
          <div className="row-top">
            <strong>{s.lastSafetySms.label} ready</strong>
            <button type="button" className="chip" onClick={s.clearSafetySms}>
              Done
            </button>
          </div>
          <span className="muted">{s.lastSafetySms.body}</span>
          <a
            className="btn primary"
            href={s.lastSafetySms.smsUri}
            style={{ display: "grid", placeItems: "center", textDecoration: "none" }}
            onClick={s.clearSafetySms}
          >
            Send “I’m done” SMS on SIM
          </a>
        </div>
      )}
      {waiting.length === 0 && <p>Nobody waited. You can go On or Off.</p>}
      {waiting.map((t) => (
        <button
          key={t.id}
          className="row"
          onClick={() => {
            s.patchThread(t.id, { waitingDuringSession: false });
            s.openThread(t.id);
          }}
        >
          <div className="badge">{t.bucket.replace("_", " ")}</div>
          <strong>{displayName(t)}</strong>
          <span className="muted">{lastPreview(t)}</span>
        </button>
      ))}
      {lastBooked && (
        <>
          <p className="muted">Optional tags for {displayName(lastBooked)}. Nothing is written unless you tap.</p>
          <div className="filters" style={{ padding: 0, flexWrap: "wrap" }}>
            {SUGGEST.map((flag) => (
              <button
                key={flag}
                className={`chip ${lastBooked.tags.includes(flag) ? "is-on" : ""}`}
                onClick={() => s.toggleFlag(lastBooked.id, flag)}
              >
                {PERSON_FLAG_LABELS[flag]}?
              </button>
            ))}
          </div>
        </>
      )}
      <button
        className="btn primary"
        onClick={() => {
          waiting.forEach((t) => s.patchThread(t.id, { waitingDuringSession: false }));
          s.setTab("inbox");
        }}
      >
        Inbox
      </button>
      <button className="btn ghost" onClick={() => s.setTab("today")}>
        Stay on Today
      </button>
    </div>
  );
}
