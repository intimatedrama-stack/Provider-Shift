# Antigravity lane — ops desk (data)

Stay on **`antigravity/ops-desk`**. Open a draft PR from this branch into `main`. Do not merge this lane to `main` unless someone explicitly asks. Never commit to `main`. Never force-push `main`. Never rewrite layout product decisions.

## Product locks (do not reopen)

- Inbox-first: the app opens on SMS + call threads.
- Four tabs only: **Inbox / Today / People / Me**. No Safety tab, no Map tab, no fifth tab.
- Starting / Done placement is owned by the layout thread. Do not invent a fifth tab or restyle the strip.
- SMS / call-first. Dual-SIM or existing Twilio. Assistant is an optional front desk.
- Private CRM flags only. Opt-in outcall kit. No GPS theater.
- No ID warehouse. No john list. No in-person escrow.
- Never change the SkipTheGames login email. Never take the STG password.
- Adult only.

Operator-only SMS is already on `main` (PR #2). Do not put Twilio secrets in chat.

## This lane may build (non-UI)

1. Copy the ops spec to `docs/provider-ops-automation.md`.
2. This file: lane rules.
3. Data model + tests for People flags, inbox buckets (Needs you / Waiting / On the book / Parked), calendar holds / buffers, session Start / Done state.
4. A draft PR whose title makes it obvious this is the Antigravity lane, not the layout thread.

Do not wait on layout sign-off for the data model. Do not implement or restyle the four-tab screens until the other Project says the layout is close enough.

## Out of this lane

- New visual chrome, tab-bar restyle, published app
- Twilio secrets, SkipTheGames login, ID warehouse, john list
- Layout / screen redesign
