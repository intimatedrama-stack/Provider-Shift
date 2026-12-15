"use client";

import { useState } from "react";
import { useShift } from "@/context/ShiftContext";

export function PinPad({ value, setValue, onFull }: { value: string; setValue: (v: string) => void; onFull: (pin: string) => void }) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
  return (
    <>
      <div className="dots">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`dot ${value.length > i ? "full" : ""}`} />
        ))}
      </div>
      <div className="pin-grid">
        {keys.map((k) => (
          <button
            key={k || "sp"}
            className="pin-key"
            disabled={!k}
            onClick={() => {
              if (k === "⌫") {
                setValue(value.slice(0, -1));
                return;
              }
              const next = (value + k).slice(0, 4);
              setValue(next);
              if (next.length === 4) onFull(next);
            }}
          >
            {k}
          </button>
        ))}
      </div>
    </>
  );
}

export function PinSetup() {
  const { setPin } = useShift();
  const [pin, set] = useState("");
  const [again, setAgain] = useState<string | null>(null);
  const [err, setErr] = useState("");

  return (
    <div className="pad">
      <h1 className="hero">{again === null ? "Set a PIN?" : "Type it again"}</h1>
      <p className="muted">Suggested, not required. Keeps the inbox off a shared lock screen. This is not your Cursor login.</p>
      {err && <p className="muted">{err}</p>}
      <PinPad
        value={pin}
        setValue={set}
        onFull={(next) => {
          if (again === null) {
            setAgain(next);
            set("");
            return;
          }
          if (next !== again) {
            setErr("Those did not match.");
            setAgain(null);
            set("");
            return;
          }
          void setPin(next);
        }}
      />
      <button className="btn ghost" onClick={() => void setPin(null)}>
        Not now
      </button>
    </div>
  );
}

export function PinLock() {
  const { unlock } = useShift();
  const [pin, set] = useState("");
  const [err, setErr] = useState("");
  return (
    <div className="pad">
      <div className="brand">Shift</div>
      <h1 className="hero">Hours</h1>
      <p className="muted">Enter PIN to open the work desk.</p>
      {err && <p className="muted">{err}</p>}
      <PinPad
        value={pin}
        setValue={set}
        onFull={(next) => {
          void unlock(next).then((ok) => {
            if (!ok) {
              setErr("Wrong PIN");
              set("");
            }
          });
        }}
      />
    </div>
  );
}
