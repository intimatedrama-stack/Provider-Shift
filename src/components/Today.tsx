"use client";

import { StartDoneBar } from "./StartDoneBar";
import { useShift } from "@/context/ShiftContext";
import { formatWindow, onTheBook } from "@/lib/format";
import { displayName } from "@/lib/triage";

export function Today() {
  const s = useShift();
  const p = s.store.profile;
  const book = onTheBook(s.store.calendar);
  const inSession = p.shiftState === "session";
  const timerOn = Boolean(p.sessionSafety?.armed);
  const threadName = (id: string) => {
    const t = s.store.threads.find((x) => x.id === id);
    return t ? displayName(t) : "Hold";
  };

  return (
    <div className="pad">
      <div className="inbox-head" style={{ padding: 0 }}>
        <h1 className="hero" style={{ margin: 0 }}>
          Today
        </h1>
        <span className="muted">{p.currentCity || p.homeCity || "Home city"}</span>
      </div>
      <p className="muted">
        {s.hoursSummary(p.hoursPreset)} · {p.bufferMinutes}m in-person buffer · {p.travelBufferMinutes}m travel for
        outcall
      </p>
      {inSession && (
        <p>
          In session{p.sessionType ? ` · ${p.sessionType}` : ""}. Work line is quiet.
          {timerOn ? " Timer on." : ""}
        </p>
      )}
      <StartDoneBar />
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
            Send safety SMS on SIM
          </a>
        </div>
      )}
      {p.bufferUntil && p.bufferUntil > Date.now() && (
        <p className="muted">Buffer on for {p.bufferMinutes} minutes after in-person so the next book is not in the gap.</p>
      )}
      <h2>On the book</h2>
      {book.length === 0 && <p className="muted">Nothing on the book yet.</p>}
      {book.map((e) => (
        <button key={e.id} className="row" onClick={() => s.openThread(e.threadId)}>
          <div className="row-top">
            <strong>{formatWindow(e.startAt, e.endAt)}</strong>
            <span className={`pill ${e.kind === "hold" ? "is-on" : ""}`}>
              {e.kind === "hold" ? "Hold" : e.sessionType}
            </span>
          </div>
          <span>
            {threadName(e.threadId)}
            {e.kind === "hold" ? " · Needs you to confirm" : ""}
            {e.kind === "book" && e.sessionType !== "content" ? " · + buffer after" : ""}
          </span>
        </button>
      ))}
      <label className="muted">Tour city</label>
      <input
        className="field"
        value={p.currentCity}
        onChange={(e) => s.patchProfile({ currentCity: e.target.value })}
        placeholder="Home city"
      />
    </div>
  );
}
