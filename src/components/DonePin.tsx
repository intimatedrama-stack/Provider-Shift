"use client";

import { useState } from "react";
import { useShift } from "@/context/ShiftContext";
import { PinPad } from "./PinScreens";

export function DonePin() {
  const s = useShift();
  const [pin, setPin] = useState("");
  return (
    <div className="pad">
      <h1 className="hero">Enter I’m-done PIN</h1>
      <p className="muted">Done plus this PIN clears the timer. Wrong PIN stays here.</p>
      <PinPad
        value={pin}
        setValue={setPin}
        onFull={(next) => {
          void s.submitDonePin(next).then(() => setPin(""));
        }}
      />
    </div>
  );
}
