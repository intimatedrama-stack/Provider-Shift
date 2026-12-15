"use client";

import { useEffect, useMemo, useState } from "react";
import { StartDoneBar } from "./StartDoneBar";
import { useShift } from "@/context/ShiftContext";
import { INBOX_BUCKETS, bucketLabel } from "@/lib/inbox";
import { displayName, lastPreview } from "@/lib/triage";
import type { Bucket } from "@/lib/types";

const FILTERS: { id: Bucket | "all"; label: string }[] = [{ id: "all", label: "All" }, ...INBOX_BUCKETS];

export function Inbox() {
  const { store, openThread, demoInbound, startNewThread, logRealInbound, lineStatus, openWorkLine } = useShift();
  const [filter, setFilter] = useState<Bucket | "all">("all");
  const [drawer, setDrawer] = useState<"none" | "new_text" | "log_in">("none");
  const [showDemo, setShowDemo] = useState(false);

  const [newPhone, setNewPhone] = useState("");
  const [newName, setNewName] = useState("");
  const [newBody, setNewBody] = useState("");

  const [inPhone, setInPhone] = useState("");
  const [inBody, setInBody] = useState("");

  const [demoPhone, setDemoPhone] = useState("5550101001");
  const [demoBody, setDemoBody] = useState("Hi, are you available tonight around 8? Incall.");
  const p = store.profile;
  const threads = store.threads;
  const deskOn = p.deskOn;

  useEffect(() => {
    if (store.lastInboundBucket) setFilter(store.lastInboundBucket);
  }, [store.lastInboundBucket, store.threads.length]);

  const counts = useMemo(() => {
    const needs = threads.filter((t) => t.bucket === "needs_you").length;
    const booked = threads.filter((t) => t.bucket === "booked").length;
    const missedOff = threads.filter((t) =>
      t.messages.some((m) => m.kind === "missed_call" && m.direction === "in"),
    ).length;
    const byBucket: Record<Bucket | "all", number> = {
      all: threads.length,
      needs_you: needs,
      waiting: threads.filter((t) => t.bucket === "waiting").length,
      booked,
      parked: threads.filter((t) => t.bucket === "parked").length,
    };
    return { needs, booked, missedOff, byBucket };
  }, [threads]);

  const shown = threads
    .filter((t) => (filter === "all" ? true : t.bucket === filter))
    .sort((a, b) => {
      const rank = (bucket: Bucket) =>
        bucket === "needs_you" ? 0 : bucket === "booked" ? 1 : bucket === "waiting" ? 2 : 3;
      const r = rank(a.bucket) - rank(b.bucket);
      if (r !== 0 && filter === "all") return r;
      return (b.messages.at(-1)?.at ?? 0) - (a.messages.at(-1)?.at ?? 0);
    });

  const pasteIntoIncoming = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setInBody(text);
    } catch {
      /* ignore clipboard denial */
    }
  };

  return (
    <>
      <StartDoneBar />
      <div className="inbox-actions">
        <button
          type="button"
          className={`btn ${drawer === "new_text" ? "primary" : ""}`}
          onClick={() => setDrawer((d) => (d === "new_text" ? "none" : "new_text"))}
        >
          New text
        </button>
        <button
          type="button"
          className={`btn ${drawer === "log_in" ? "primary" : ""}`}
          onClick={() => setDrawer((d) => (d === "log_in" ? "none" : "log_in"))}
        >
          Log incoming
        </button>
      </div>

      {drawer === "new_text" && (
        <div className="compose-card">
          <div className="row-top">
            <strong>
              {lineStatus.transport === "sim"
                ? "New text on your SIM"
                : lineStatus.transport === "voip_api"
                  ? "New VoIP SMS"
                  : "New text"}
            </strong>
            <button type="button" className="chip" onClick={() => setDrawer("none")}>
              Close
            </button>
          </div>
          <label className="muted" htmlFor="new-text-phone">
            Phone number
          </label>
          <input
            id="new-text-phone"
            className="field"
            type="tel"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="+1 (415) 555-0199"
          />
          <label className="muted" htmlFor="new-text-name">
            First name (optional)
          </label>
          <input
            id="new-text-name"
            className="field"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Optional label"
          />
          <label className="muted" htmlFor="new-text-body">
            Message
          </label>
          <textarea
            id="new-text-body"
            className="field"
            rows={3}
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            placeholder="Write your SMS…"
          />
          <button
            type="button"
            className="btn primary"
            onClick={async () => {
              const ok = await startNewThread(newPhone, newBody, newName);
              if (ok) {
                setNewPhone("");
                setNewName("");
                setNewBody("");
                setDrawer("none");
              }
            }}
          >
            {lineStatus.transport === "sim" ? "Send on SIM" : lineStatus.transport === "voip_api" ? "Send VoIP SMS" : "Send"}
          </button>
        </div>
      )}

      {drawer === "log_in" && (
        <div className="compose-card">
          <div className="row-top">
            <strong>Log incoming SIM / VoIP text or call</strong>
            <button type="button" className="chip" onClick={() => setDrawer("none")}>
              Close
            </button>
          </div>
          <span className="muted">
            Paste a text from your phone SIM or VoIP app so Shift sorts it and drafts the reply.
          </span>
          <label className="muted" htmlFor="log-in-phone">
            Sender number
          </label>
          <input
            id="log-in-phone"
            className="field"
            type="tel"
            value={inPhone}
            onChange={(e) => setInPhone(e.target.value)}
            placeholder="+1 (415) 555-0199"
          />
          <div className="row-top">
            <label className="muted" htmlFor="log-in-body">
              Incoming text
            </label>
            <button type="button" className="chip-link" onClick={() => void pasteIntoIncoming()}>
              Paste
            </button>
          </div>
          <textarea
            id="log-in-body"
            className="field"
            rows={3}
            value={inBody}
            onChange={(e) => setInBody(e.target.value)}
            placeholder="Paste what they texted…"
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                if (logRealInbound(inPhone, inBody, "sms")) {
                  setInPhone("");
                  setInBody("");
                  setDrawer("none");
                }
              }}
            >
              Log text
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (logRealInbound(inPhone, "", "missed_call", 15)) {
                  setInPhone("");
                  setInBody("");
                  setDrawer("none");
                }
              }}
            >
              Log missed call
            </button>
          </div>
        </div>
      )}

      <div className="inbox-head">
        <strong>Inbox</strong>
        <span className={`pill ${deskOn ? "is-on" : ""}`}>
          {deskOn ? `Needs you: ${counts.needs}` : "Real texts on top"}
        </span>
      </div>
      <div className="stats">
        <div className="stat">
          <b>{counts.needs}</b>
          <span>waiting on you</span>
        </div>
        <div className="stat">
          <b>{counts.booked}</b>
          <span>on the book today</span>
        </div>
        <div className="stat">
          <b>{p.shiftState === "off" ? counts.missedOff : 0}</b>
          <span>missed while Off</span>
        </div>
      </div>
      <div className="filters">
        {FILTERS.map((f) => (
          <button key={f.id} className={`chip ${filter === f.id ? "is-on" : ""}`} onClick={() => setFilter(f.id)}>
            {f.label}
            {counts.byBucket[f.id] ? ` ${counts.byBucket[f.id]}` : ""}
          </button>
        ))}
      </div>
      <div className="list">
        {shown.length === 0 && threads.length === 0 && (
          <div className="empty">
            No texts yet. Tap <strong>New text</strong>, <strong>Log incoming</strong>, or copy your work number onto
            the ad.
            {lineStatus.number && <div className="work-number">{lineStatus.number}</div>}
            <button type="button" className="btn" style={{ marginTop: 12 }} onClick={openWorkLine}>
              Set up Phone SIM or VoIP
            </button>
          </div>
        )}
        {shown.length === 0 && threads.length > 0 && (
          <div className="empty">
            Nothing in {filter === "all" ? "the inbox" : FILTERS.find((f) => f.id === filter)?.label}.
            <button className="btn" style={{ marginTop: 12 }} onClick={() => setFilter("all")}>
              Show all
            </button>
          </div>
        )}
        {shown.map((t) => (
          <button key={t.id} className="row" onClick={() => openThread(t.id)}>
            <div className="row-top">
              <strong>{displayName(t)}</strong>
              <span className={`pill ${t.bucket === "needs_you" ? "is-on" : ""}`}>{bucketLabel(t.bucket)}</span>
            </div>
            <span className="muted">{lastPreview(t)}</span>
            {t.parkedReason && <span className="muted">{t.parkedReason}</span>}
          </button>
        ))}

        {lineStatus.transport === "demo" && (
          <div className="row" style={{ marginTop: 18 }}>
            <div className="row-top">
              <strong>Test sample texts</strong>
              <button type="button" className="chip" onClick={() => setShowDemo((v) => !v)}>
                {showDemo ? "Hide" : "Open"}
              </button>
            </div>
            <span className="muted">Try Shift triage now, or connect your current SIM / VoIP line in Me.</span>
            {showDemo && (
              <>
                <input className="field" value={demoPhone} onChange={(e) => setDemoPhone(e.target.value)} aria-label="Demo phone" />
                <textarea className="field" rows={3} value={demoBody} onChange={(e) => setDemoBody(e.target.value)} />
                <button className="btn primary" onClick={() => demoInbound(demoPhone, demoBody, "sms")}>
                  Simulate booking text
                </button>
                <button className="btn" onClick={() => demoInbound(demoPhone, "", "missed_call", 18)}>
                  Simulate missed call
                </button>
                <button className="btn" onClick={() => demoInbound(demoPhone, "you up", "sms")}>
                  Simulate empty “you up”
                </button>
                <button className="btn" onClick={() => demoInbound(demoPhone, "", "missed_call", 1)}>
                  Simulate one-ring
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
