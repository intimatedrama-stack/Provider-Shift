"use client";

import { useShift } from "@/context/ShiftContext";

export function StartPick() {
  const s = useShift();
  const types = s.sessionTypes();
  return (
    <div className="pad">
      <button className="btn ghost" onClick={s.back}>
        Back
      </button>
      <h1 className="hero">Starting</h1>
      <p className="muted">Work line goes quiet. Auto-reply by SMS. Safety kit only if you turned it on in Me.</p>
      {types.map((t) => (
        <button key={t} className="pick" onClick={() => s.pickSessionType(t)}>
          {t}
          <small>
            {t === "outcall"
              ? "May open the outcall sheet if that kit is on."
              : t === "car"
                ? "Same kit as outcall if you opted in. You can skip."
                : t === "incall"
                  ? "No where-field. No live location."
                  : "Timer hidden unless you asked."}
          </small>
        </button>
      ))}
    </div>
  );
}
