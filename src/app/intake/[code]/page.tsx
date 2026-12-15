"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { defaultIntakeQuestions } from "@/lib/defaults";

const STORAGE_PREFIX = "shift.intake.";

export default function IntakePage() {
  const params = useParams<{ code: string }>();
  const code = params?.code ?? "preview";
  const [questions, setQuestions] = useState<string[]>(() => defaultIntakeQuestions("both"));
  const [answers, setAnswers] = useState<string[]>(() => defaultIntakeQuestions("both").map(() => ""));
  const [adult, setAdult] = useState(false);
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!code || code === "preview") return;
    fetch(`/api/intake/${encodeURIComponent(code)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { questions?: string[] } | null) => {
        if (data?.questions?.length) {
          setQuestions(data.questions);
          setAnswers((prev) => data.questions!.map((_, idx) => prev[idx] ?? ""));
        }
      })
      .catch(() => undefined);
  }, [code]);

  if (done) {
    return (
      <div className="phone scale-large">
        <div className="pad">
          <div className="brand">Shift</div>
          <h1 className="hero">Got it</h1>
          <p>They’ll text you back. You can close this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="phone scale-large">
      <div className="pad">
        <div className="brand">Shift</div>
        <h1 className="hero">Short page before a call</h1>
        <p className="muted">{questions.length} quick questions. No ID photos. Adults only.</p>
        <label className="pick" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
          I am 19 or older
        </label>
        {questions.map((q, i) => (
          <label key={`${i}-${q}`}>
            <span className="muted">{q}</span>
            <input
              className="field"
              value={answers[i] ?? ""}
              onChange={(e) => {
                const next = [...answers];
                next[i] = e.target.value;
                setAnswers(next);
              }}
            />
          </label>
        ))}
        {err && <p className="muted" style={{ color: "var(--danger)" }}>{err}</p>}
        <button
          className="btn primary"
          disabled={!adult || sending}
          onClick={async () => {
            setSending(true);
            setErr(null);
            try {
              window.localStorage.setItem(
                `${STORAGE_PREFIX}${code}`,
                JSON.stringify({ code, at: Date.now(), answers }),
              );
            } catch {
              /* ignore quota */
            }
            try {
              const res = await fetch(`/api/intake/${encodeURIComponent(code)}`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ answers }),
              });
              if (!res.ok) {
                const body = (await res.json().catch(() => ({}))) as { error?: string };
                setErr(body.error || "Could not send right now. Try again.");
                setSending(false);
                return;
              }
              setDone(true);
            } catch {
              setErr("Could not reach the page. Try again.");
              setSending(false);
            }
          }}
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </div>
    </div>
  );
}
