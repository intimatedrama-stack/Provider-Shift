"use client";

import { useShift } from "@/context/ShiftContext";

export function AgeGate() {
  const { confirmAge } = useShift();
  return (
    <div className="pad">
      <div className="brand">Shift</div>
      <h1 className="hero">Adults only</h1>
      <p className="muted">
        Shift is a work desk for people who already advertise. Listings start at 19. We do not allow under-18
        accounts.
      </p>
      <button className="btn primary" onClick={() => confirmAge(true)}>
        I am 19 or older
      </button>
      <button className="btn" onClick={() => confirmAge(false)}>
        I am under 19
      </button>
    </div>
  );
}
