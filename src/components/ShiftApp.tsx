"use client";

import { ShiftProvider, useShift } from "@/context/ShiftContext";
import { Aftercare } from "./Aftercare";
import { AgeGate } from "./AgeGate";
import { DonePin } from "./DonePin";
import { Inbox } from "./Inbox";
import { Me } from "./Me";
import { Onboarding } from "./Onboarding";
import { OutcallSheet } from "./OutcallSheet";
import { People } from "./People";
import { PinLock, PinSetup } from "./PinScreens";
import { StartPick } from "./StartPick";
import { ThreadView } from "./ThreadView";
import { Today } from "./Today";

function Shell() {
  const { store, screen, tab, setTab, setShiftState, setDeskOn, lineStatus, openWorkLine, toast, confirm, closeConfirm } =
    useShift();
  const p = store.profile;
  const overlay = screen === "thread" || screen === "outcall" || screen === "start_pick" || screen === "done_pin";
  const showChrome = [
    "inbox",
    "today",
    "people",
    "me",
    "thread",
    "person",
    "aftercare",
    "intake_edit",
    "start_pick",
    "outcall",
    "done_pin",
    "me_safety",
    "me_work",
  ].includes(screen);

  return (
    <div className={`phone scale-${p.fontScale}`}>
      {showChrome && (
        <>
          <div className="topbar">
            <div className="brand">Shift</div>
            <div className="desk-label">Desk {p.deskOn ? "on" : "off"}</div>
          </div>
          <div className="states">
            {(["off", "on", "session"] as const).map((state) => (
              <button
                key={state}
                className={`state ${state} ${p.shiftState === state ? "is-on" : ""}`}
                onClick={() => setShiftState(state)}
              >
                {state === "session" ? "In session" : state === "on" ? "On" : "Off"}
              </button>
            ))}
          </div>
          <div className="desk-row">
            <span className="muted">Work line silent when Off or In session</span>
            <button
              type="button"
              className={`toggle ${p.deskOn ? "on" : ""}`}
              aria-label={p.deskOn ? "Desk on" : "Desk off"}
              onClick={() => setDeskOn(!p.deskOn)}
            />
          </div>
          <div className="mode-row">
            <button
              type="button"
              className={`mode-pill ${lineStatus.live ? "live" : ""}`}
              onClick={openWorkLine}
              aria-label={`Work line status: ${lineStatus.label}`}
            >
              {lineStatus.label}
            </button>
          </div>
        </>
      )}

      <div className="stage">
        {screen === "age" && <AgeGate />}
        {screen === "onboard" && <Onboarding />}
        {screen === "pin_setup" && <PinSetup />}
        {screen === "pin_lock" && <PinLock />}
        {screen === "inbox" && <Inbox />}
        {screen === "thread" && <ThreadView />}
        {screen === "today" && <Today />}
        {screen === "aftercare" && <Aftercare />}
        {(screen === "people" || screen === "person") && <People />}
        {(screen === "me" || screen === "intake_edit" || screen === "me_safety" || screen === "me_work") && <Me />}
        {screen === "start_pick" && <StartPick />}
        {screen === "outcall" && <OutcallSheet />}
        {screen === "done_pin" && <DonePin />}
      </div>

      {showChrome && !overlay && screen !== "aftercare" && (
        <nav className="tabs">
          {(
            [
              ["inbox", "Inbox"],
              ["today", "Today"],
              ["people", "People"],
              ["me", "Me"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className={`tab ${tab === id ? "is-on" : ""}`} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>
      )}

      {toast && <div className="toast">{toast}</div>}
      {confirm && (
        <div className="modal-back" onClick={closeConfirm}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{confirm.title}</h2>
            <p className="muted">{confirm.body}</p>
            <button
              className="btn primary"
              onClick={() => {
                confirm.action();
                closeConfirm();
              }}
            >
              Yes
            </button>
            <button className="btn ghost" onClick={closeConfirm}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ShiftApp() {
  return (
    <ShiftProvider>
      <Shell />
    </ShiftProvider>
  );
}
