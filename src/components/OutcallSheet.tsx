"use client";

import { useState } from "react";
import { useShift } from "@/context/ShiftContext";
import { carCanSkip } from "@/lib/outcall";

export function OutcallSheet() {
  const s = useShift();
  const p = s.store.profile;
  const type = s.pendingType ?? "outcall";
  const trusted = p.trustedName.trim() || "trusted contact";
  const [where, setWhere] = useState("");
  const [duration, setDuration] = useState("90");
  const [notes, setNotes] = useState("");
  const [liveLoc, setLiveLoc] = useState(false);
  const [warned, setWarned] = useState(false);

  const start = () => {
    if (!where.trim() && !warned) {
      setWarned(true);
      return;
    }
    s.confirmOutcallStart({
      where: where.trim(),
      durationMin: Math.max(15, Number(duration) || 90),
      notes: notes.trim(),
      liveLocation: liveLoc,
    });
  };

  return (
    <div className="pad">
      <h1 className="hero">Starting · {type}</h1>
      <p className="muted">
        Trusted contact only. PIN is asked on Done, not here.
        {type === "car" ? " Car can skip." : ""}
      </p>
      <label className="muted">Where</label>
      <input
        className="field"
        value={where}
        onChange={(e) => setWhere(e.target.value)}
        placeholder="Neighborhood, hotel, area — not a street address"
      />
      {warned && !where.trim() && <p className="muted">Empty is allowed if you insist. Tap send again.</p>}
      <label className="muted">How long (minutes)</label>
      <input className="field" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
      <label className="muted">Notes for {trusted}</label>
      <textarea
        className="field"
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Code word, call if you don’t hear — Shift does not interpret this."
      />
      <button className={`pick ${liveLoc ? "is-on" : ""}`} onClick={() => setLiveLoc(!liveLoc)}>
        Live location to {trusted}
        <small>Off until you flip it this session. Never to the client. Never a Shift map.</small>
      </button>
      <button className="btn primary" onClick={start}>
        Send to {trusted} and start
      </button>
      {carCanSkip(type) && (
        <button className="btn ghost" onClick={s.skipOutcallSafety}>
          Skip safety
        </button>
      )}
      <button className="btn ghost" onClick={s.back}>
        Cancel
      </button>
    </div>
  );
}
