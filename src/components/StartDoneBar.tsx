"use client";

import { useShift } from "@/context/ShiftContext";

export function StartDoneBar() {
  const s = useShift();
  const inSession = s.store.profile.shiftState === "session";
  return (
    <div className="start-done">
      <button className={`btn ${inSession ? "" : "primary"}`} onClick={s.beginStarting} disabled={inSession}>
        Starting
      </button>
      <button className={`btn ${inSession ? "primary" : ""}`} onClick={() => s.requestDone()}>
        Done
      </button>
    </div>
  );
}
