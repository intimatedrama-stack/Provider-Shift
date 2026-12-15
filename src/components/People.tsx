"use client";

import { useShift } from "@/context/ShiftContext";
import { flagList } from "@/lib/format";
import { PERSON_FLAG_LABELS, PERSON_FLAGS } from "@/lib/people";
import { displayName, lastPreview } from "@/lib/triage";

export function People() {
  const s = useShift();
  const thread = s.store.threads.find((t) => t.id === s.activeId);
  if (s.screen === "person" && thread) {
    return (
      <div className="pad">
        <button className="btn ghost" onClick={s.back}>
          Back
        </button>
        <h1 className="hero">{displayName(thread)}</h1>
        <p className="muted">{thread.phone}</p>
        <p className="muted">Private to this account. Never a shared list.</p>
        <input
          className="field"
          value={thread.name}
          placeholder="First name"
          onChange={(e) => s.patchThread(thread.id, { name: e.target.value })}
        />
        <textarea
          className="field"
          rows={4}
          placeholder="Private note. Not an address book. Prefer on-device."
          value={thread.notes}
          onChange={(e) => s.patchThread(thread.id, { notes: e.target.value })}
        />
        <div className="filters" style={{ padding: 0, flexWrap: "wrap" }}>
          {PERSON_FLAGS.map((flag) => (
            <button
              key={flag}
              className={`chip ${thread.tags.includes(flag) ? "is-on" : ""}`}
              onClick={() => s.toggleFlag(thread.id, flag)}
            >
              {PERSON_FLAG_LABELS[flag]}
            </button>
          ))}
        </div>
        <button className="btn primary" onClick={() => s.openThread(thread.id)}>
          Open texts
        </button>
      </div>
    );
  }

  const people = [...s.store.threads].sort((a, b) => (b.messages.at(-1)?.at ?? 0) - (a.messages.at(-1)?.at ?? 0));
  return (
    <div className="pad">
      <h1 className="hero">People</h1>
      <p className="muted">Private to this account. Never a shared list.</p>
      {people.length === 0 && <p className="empty">No people yet. They appear when they text or call.</p>}
      {people.map((t) => (
        <button key={t.id} className="row" onClick={() => s.openPerson(t.id)}>
          <div className="row-top">
            <strong>{displayName(t)}</strong>
            <span className="muted">{t.messages.at(-1)?.at ? new Date(t.messages.at(-1)!.at).toLocaleString() : ""}</span>
          </div>
          <span className="muted">{flagList(t.tags, PERSON_FLAG_LABELS, PERSON_FLAGS) || lastPreview(t)}</span>
          <span className="muted">{t.phone}</span>
        </button>
      ))}
    </div>
  );
}
