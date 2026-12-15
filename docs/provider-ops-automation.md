# Shift — provider ops desk

**For:** B C  
**Kind:** one phone app that runs booking, screening, CRM, and incall/outcall/car safety on the work line they already have  
**Not:** a three-button planner, a new classifieds site, a dating app, or a place to find or pay for in-person sex  
**Current product.** The simple daily-loop spec ([provider-companion-app.md](./provider-companion-app.md)) is the **low-tech path**, not the product.  
**Builds on:** [skipthegames-provider-solutions.md](./skipthegames-provider-solutions.md) · [skipthegames-provider-analysis.md](./skipthegames-provider-analysis.md)

SkipTheGames is a city bulletin board. Ads go up; clients **text and call**. Shift is the missing **ops desk** for that phone: plug in the line they already use, optionally let a smart assistant screen and book, keep a private book of who pays and who wastes time, refuse double-books, and run an opt-in check-in for incall / outcall / car. It is for adults who already advertise. It does not match people, take a cut of dates, store anyone’s ID, or publish a john list.

Working title stays **Shift**. The app can still look like a shift planner if someone else picks up the phone. That is the **cover**, not the job. The job is: **never miss a real new client, and have the date lined up before they pick up the phone.**

**Correction (from B C):** Off / On / In session is too thin as the whole product. Those three states remain as the door on the work line and as the path for anyone who ignores the assistant. Automation of booking, screening, CRM, and safety is the product.

---

## What success looks like

A provider who is not very technical can, in one sitting, point Shift at **the phone they already work from** (this SIM, native SMS, or an existing Twilio number/API key). New texts get screened and parked or booked without them living in Messages. A real first-time client does not die in a 40-message chat or while they are with someone else. When they do pick up the phone, intake is done, the slot is free, buffers are on the book, and they already know if this number is a high-payer, a flake, or a fake-bill flag **they** put there last time.

They can turn the assistant off. Then Shift is still the simple inbox: silence the work line, auto-reply, sort who texted. **Low-tech is a complete product**, not a demo mode. High-automation is the default we offer, not a power-user maze.

| They should feel | They should not feel |
| --- | --- |
| Ops finished before the call | A second job called “admin” |
| Real new clients never wait behind “you up?” | Guilt for not answering at 3am |
| They can override any reply or booking | Locked into a bot they cannot stop |
| The phone looks like hours on/off | A sex-work dashboard on the lock screen |

---

## Phone integration — plug into what they already have

Shift does not mint a second identity unless they ask. Most people already trained clients onto one number. Day one is **attach that line**.

### Three plugs (pick one; mix later)

| They already have | What they do | What Shift does on that line |
| --- | --- | --- |
| **Native SMS / this phone** | Grant Messages + Phone. “Use the texts on this phone.” | Inbox is those threads. Off / In session silences work notifications and auto-replies by SMS. Family threads stay out of the work inbox as far as the OS allows. |
| **Dual-SIM or a dedicated work phone** | Tap **This SIM is work.** | Only that SIM is the work line: silence, auto-reply, log SMS and calls. Personal SIM is left alone. Cheap Android dual-SIM is a first-class path, not an afterthought. |
| **Existing Twilio (or compatible) API key** | In **Me → Work line**, paste Account SID, API key/token, and the **From** number already on the ad. Keys stay in their account, never in chat. | Shift sends and receives on **that** number. No new line to reprint. Webhooks point at Shift. Voice: optional forward to their handset during On; voicemail/missed during Off / In session. |

**Shift-issued number** remains an option if they have no work line yet: copy it onto the SkipTheGames ad. It is not required if they already have Twilio or a work SIM.

**Do not:**

- Force a new number on someone who finally trained clients onto one.
- Ask for the SkipTheGames password or a login-email change.
- Put API keys in onboarding chat, screenshots, or support tickets.
- Ingest WhatsApp / Snap / FaceTime in v1 (they can note “Snap” on a Person by hand).

**No-app path:** they text START to the work number (theirs via Twilio, or Shift-issued). Short texts collect hours and meet vs content. Auto-replies are ordinary SMS. The app, when installed later, shows the same inbox. Cheap phones, shared phones, and people who will not sign into an App Store still get the desk.

---

## Two ways to run the desk

Same app. One switch on **Me**: **Assistant on / Assistant off.** Default after onboarding is **on**, with a huge **I’ll handle texts myself** so they are not trapped. Changing it never deletes the book.

### Low-tech (assistant off) — the old MVP, still complete

Off / On / In session. Inbox of SMS + calls. Park obvious waste. Intake link as a suggested first reply. Start / Done. People as a private list they tag by hand. They live in the thread if they want. This is how Maya with kids, Priya on a cheap Android, or anyone burned out keeps using Shift.

### Assistant on — ops done before they pick up

The assistant is a **hired front desk**, not a personality and not an unsupervised account. It only sends from templates and rules the provider wrote or accepted. Every send is visible in the thread. **Take over** is always one tap. Undo send when the carrier still allows it.

It does four jobs, in order:

1. **Answer** so a real new client is not left on read.
2. **Screen** (intake link + light pattern filter) so they are not on a 20-minute call with a time-waster.
3. **Book** only into free time (hours, buffers, touring city, existing holds).
4. **Park** waste, scams, IOUs, and power-trips so the inbox is people who can actually show up.

It does **not** argue, shame, diagnose, or “handle” money. It does not invent rates. If unsure, it **parks and pings Needs you** rather than guessing.

---

## The assistant loop (the spine)

This is a weekday with the assistant on. It happens in **real SMS and real calls** on the plugged-in work line.

### 1. A text or call lands

Work line only. After hours or In session: no ring; one auto-reply SMS they wrote (“I answer [hours] / I’ll text back after”). Missed calls attach to the thread. The assistant still **reads** the inbound so a real new client is not lost; it does not chat at 3am unless they set “book nights.”

Known number → load private CRM flags (device/account, never shared).  
Unknown number → treat as **possible new client** (protect this path; do not bury it under Parked).

### 2. Classify (seconds, not a dashboard)

Private, reversible labels. Provider always overrides with one tap.

| Bucket | Typical signals (their rules + defaults) | What the assistant does |
| --- | --- | --- |
| **Real / new** | Adult, asking about time or incall vs outcall vs content, not only “rates?” spam | Reply + send intake link. Hold a slot only after intake (or after they mark Regulars skip). |
| **Regular** | Number already in People, not do-not-book | Short confirm; skip full intake unless they expired the shortcut. Offer next free window. |
| **Waste** | Empty “you up?”, sticker-only, wrong type (meet on a content ad), one-ring hangup | Park. Optional one-line SMS: “I book from the form; I don’t chat to book.” |
| **Haggle / IOU / pay later** | “What’s your real price,” “short,” “I’ll pay after,” “IOU,” “Venmo when I’m there” | Park. Template they approved: they do not book on credit or on a promise. No debate. |
| **Scam / fake pay** | Gift-card verify, “I already paid” with a screenshot story, deposit-to-them pressure, obvious bot | Park. Do not coach a counter-scam. Optional: “I don’t take [that]. Use the form.” |
| **Power-trip / weirdo** | Insults, “I know people,” demands to drop screening, location control, threats | Park + **Needs you** if it feels unsafe to auto-reply. Default reply can be silence. |
| **Do-not-book / fake-bill / flake (their tag)** | Flag they entered after a past date | Do not offer a slot. Optional freeze SMS they wrote, or silence. |

**Never miss a real new client** is a hard rule: unknown + looks like a booking question **cannot** auto-park. If the classifier is unsure, it goes to **Needs you**, not Parked.

### 3. Screen without a long call

First outbound on a new thread is usually an **SMS with a short intake link**, not a novel and not “call me.” Copy they control. Default questions (they can edit; we do not ship government-ID questions):

- Adult confirmation (required). Under-18 → hard stop, no book, no chat tools.
- Incall / outcall / car / content (only the modes they offer).
- Window they want, length.
- Rates **acknowledged** (their card, not a pay button).
- Screening questions **they** wrote (reference style, two-way, whatever they already use). No ID warehouse. No “upload your license to our servers.”

Regulars skip. “Just call them” is always allowed; the assistant then stays quiet on that thread until they tap **Assistant back on this thread**.

### 4. Line up the date (calendar is the source of truth)

When intake is complete (or skipped for a regular):

- Read **Today**: working hours, existing books, session + buffer, travel buffer for outcall, tour city if they are not home.
- Offer **one or two** real windows. Never a slot that collides. Never a slot inside someone else’s buffer.
- Client picks by reply or by the same short page.
- Shift places a **hold**, sends a confirm SMS, and moves the thread to **On the book**.
- Optional: confirm-an-hour-before SMS. No-show handling is a template, not a punishment product.

If nothing fits: honest SMS (“next opening is [time]”) and stay in **Waiting on them**. Do not ghost a real new client because Tuesday is full.

**Cancellations:**

- Client cancels → slot frees immediately; buffer may stay if they are already traveling; next **Needs you** / waitlist person can be offered that window **only if** the provider turned waitlist on. Default waitlist is off (no surprise mass-texts).
- Provider cancels → one SMS they wrote; slot opens; assistant does not auto-fill unless they said so.
- Flake tag is **optional aftercare**, never automatic from one cancel.

### 5. They pick up only if they want to

**Needs you** is now a short list of exceptions, not the whole book:

- Unsure classifier (possible real new client).
- They tapped take over.
- Safety ping (timer, weird thread).
- High-payer regular asking for something off-menu (assistant must not invent a yes).
- Call in hours from a screened number they said may ring through.

A typical good hour: they glance, see **2 on the book**, **0 needs you**, and go back to life. That is the product working.

### 6. Session

They tap **Starting** and pick incall / outcall / car / content (only types they use).

- Work line silent. Auto-reply SMS.
- Assistant **does not book over this session**. Inbound real clients get the auto-reply plus a later window, not “come now.”
- Optional safety protocol for that type (below) runs if they opted in once.
- Cheap phones: local session flag; SMS sends when the radio is back.

### 7. Aftercare (still thirty seconds)

**Done** is still the most important button after **On**.

1. Work line returns to On, or Off if quiet hours started.
2. Who texted or called, already sorted — including anyone the assistant booked or parked while they were busy.
3. Optional tags on the person they just saw (CRM flags below). Skip is fine.
4. If a safety timer was running: **Done** (or the finished text) **plus the local PIN** deactivates it and sends the “I’m done” note they wrote. Wrong PIN or no PIN does not clear the timer (outcall protocol below).
5. One quiet republish reminder only if a busy-city ad is aging — never during the session.

Then On or Off. There is still no fourth state called “catch up on admin.” The assistant was the admin.

---

## CRM — private book, not a public blacklist

**People** is a high-payer / problem memory for **this provider only**. Tags are entered by them (or suggested after a session for them to accept). They never leave the account. They are never a searchable john list, never synced to SkipTheGames, never shown to other providers, never used as a marketing graph.

### Flags we ship (names in the UI stay plain)

| Flag | Meaning | What automation may do |
| --- | --- | --- |
| **High-payer** | Tips, books long, easy | Surface on Needs you if they text; do not make them wait behind tire-kickers; do not auto-park. |
| **No-tip** | They noted it | Neutral. Do not shame in SMS. Sort order only if they want “prefer high-payer first.” |
| **Haggler** | Rate arguments | Default: park + no-debate template. Override always. |
| **Flake** | No-show / last-second vanish | Do not auto-offer same-day holds; require a confirm SMS they wrote. |
| **IOU / pay-later** | Tried to book on credit | Refuse a slot; template: they don’t book that way. |
| **Fake-bill** | They got counterfeit or a fake transfer story | Do not book. Silence or freeze template. **No how-to on detecting bills** in the product. |
| **Pushy** | Power-trip, insults, control | Park; default silence. Needs you if the thread feels hot. |
| **Regular** | Known, screened enough | Skip intake; easier book. |
| **Do-not-book** | Hard no | No slot, no assistant charm. |

Plus the mechanical states: new, waiting on intake, on the book, parked.

**Notes:** first name or number, last SMS/call, which line, a private note. No photos required. No government ID fields. Address is never a structured field — if they type a meeting note, prefer on-device and warn on shared phones.

**After a date:** Done can suggest flags (“flake? high-payer?”) as chips. Nothing is written unless they tap. The assistant does **not** auto-flag fake-bill or weirdo from vibes.

---

## Calendar — the book cannot lie

**Today** is the calendar, not a mood board.

Must prevent:

- Two people in the same slot.
- A book landing inside the **buffer** after an in-person session (default 30 minutes, easy to change or off).
- Outcall stacked without a **travel buffer** they set (or a default they can ignore).
- A book in a city they are not in (touring range).
- A book while **In session** (hold for after, or next free window).
- A book outside **On** hours unless they allow nights.

**Touring:** home city plus date-ranged other cities on Today. Ads reminder to **stop** the old city when the trip ends. Same work number across cities. Assistant only offers times that exist in the city they marked as current.

**Holds vs books:** a hold expires if the client never confirms (their timeout, default 15–30 minutes). Expired holds go back to free. A real new client must be able to take that slot; that is how we do not miss them.

**Content sessions** are on the same calendar so a long custom cannot collide with an incall. Content-only providers never see incall/outcall/car furniture.

---

## Safety protocol — opt-in check-in, not GPS theater

Safety means the provider can tell someone they trust that a session **started**, and that person hears if **Done** never comes. It does not mean Shift certified a stranger. **Default is off. Not in onboarding.** Starting a session never surprises them with location or a public alert.

Turned on once in **Me → Safety**, per session type. Trusted contact is not a client.

| Type | What we offer | What we do not do |
| --- | --- | --- |
| **Incall** | Timer; trusted contact; messages they wrote; optional “I’m in session” text. **No live location by default** (home/incall address leak). | No live map. No address book of incall locations in the cloud. No “safe house” badge. |
| **Outcall** | Full **outcall kit** below (packet + optional live location to the trusted contact only + PIN to clear). | No GPS to the client. Shift is not a surveillance product (we do not watch providers on a map). No public maps. |
| **Car** | Same kit as outcall, **skippable** each start (suggest once). | No geofence theater. No share-trip with the client. |
| **Content** | Timer hidden unless they ask. | Do not treat a video call as a door risk. |

If the trusted contact never answers, the timer still does not pretend the session was safe. Copy stays humble. They can always refuse or leave; we do not punish them for stopping a timer **the right way** (Done or finished text **plus PIN**).

Work number on the ad (not the family SIM) remains the biggest safety feature that is not a timer.

### Outcall kit (and skippable car)

Opt-in in **Me → Safety → Outcall** (car is a second toggle: “use the same kit”). Off until they choose it. Never shown in the three/four onboarding taps.

**Start packet** (they fill this on the **Starting** screen for outcall; car can skip the whole sheet):

- **Where I’m going** — they type a neighborhood, hotel name, or area. Not a required street address. Not a home-address field. Empty is allowed if they insist; we warn once.
- **How long** — sets the timer (pre-filled from the booked length + buffer if a book exists).
- **Important notes** — free text (code word, “call if you don’t hear,” parking, whatever they want the contact to have). Shift does not interpret it.
- **Live location to [trusted contact]** — off until they flip it **this session**. Goes to that contact only.

**Deactivate (finished / check-in):** the timer stays live until they **(1)** tap **Done** *or* send the finished text they pre-wrote, **and (2)** enter the **local I’m-done PIN**. Either half alone does nothing. The PIN lives in the device keychain; it is not uploaded; it is not the SkipTheGames password; it may be distinct from the app-unlock PIN so a roommate who knows the decoy cannot clear a check-in.

**Failsafe:** if the PIN is **wrong** (after one silent retry for a typo) **or never entered** before the timer ends, the trusted contact gets the **“I’m not done”** message **they** wrote, plus the start packet (area / duration / notes) and live location if that toggle was on. A wrong PIN does **not** stop the timer. After a failsafe they can still send a real Done+PIN; that sends the “I’m actually done” follow-up they wrote — it does not rewind the alert.

**Who sees GPS**

- Trusted contact: only if live location is on for this session.
- Client: never.
- Shift as a product: never. No provider map in our dashboard, no “we’re watching you,” no public or shared map. If a server must relay an encrypted ping so the contact’s link can update, it is a blind pipe: we do not display it, and we do not keep a location history.

**Encryption (honest):**

- **PIN:** local only.
- **Destination + notes:** stay on-device. Do **not** write them plaintext into a shared cloud log, analytics, or a support inbox. Calendar may show “outcall, 2h” without the area string.
- **SMS is not encrypted.** Carriers (and anyone with the phone) can read a text. Do not label an SMS check-in as E2E.
- **Prefer E2E when they already have it:** “Send via Signal” (or another E2E app they pick) for the packet and the done / not-done messages.
- **Fallback:** an **encrypted Shift check-in link** (HTTPS in transit; payload encrypted so our servers see ciphertext; decryption key in the link fragment, not stored as plaintext next to the destination). Honest limit: whoever has the SMS/link can open it; that is still better than Shift logging the hotel name.
- Live location: OS share-to-contact, or updates on that encrypted link. Not a Shift-owned live map product.

**Incall:** this kit’s live-location toggle is hidden. Timer + trusted-contact texts only, unless they later unhide it in Me with a warning that it can leak a home/incall address.

---

## Filters — weirdos, scammers, fake bills, IOUs, power-trips

The filter is **park + template + CRM**, not a public list and not a sting detector.

**Parked (not deleted)** when:

- Empty ping, sticker, “you up?”
- Haggling-only, “what’s your lowest”
- “I’ll pay later,” “short,” IOU, “cash when we’re done” after they said prepaid/deposit is not even in the product — they do not extend credit
- Fake payment stories, gift-card “verification,” “send me a code”
- Insults, threats, “I know cops / I know your site,” demands to skip screening
- Meet ask on a content ad (or the reverse)
- Number they tagged fake-bill, do-not-book, or pushy
- One-ring hangups (until they promote)

**Needs you (do not auto-park):**

- Unknown number that looks like a real book
- High-payer regular
- Anything the model is unsure about
- A call in hours from someone already screened, if they allow rings

**Human override always:** Promote from Parked, demote from Booked, edit the outbound, take over the thread, turn the assistant off globally or per thread.

We will not ship: shared blacklists, scraped IDs, “bad john” maps, deposit/escrow checkout, or copy that coaches how to hide from police or how to pass a fake bill.

---

## Information architecture

Four tabs. Big targets. No fifth tab. The always-on strip is still **Off | On | In session**. Assistant state is a small label there: **Desk on** / **Desk off**, not a fifth mode.

| Tab | Job |
| --- | --- |
| **Inbox** | SMS + calls. Needs you / Waiting / On the book / Parked. Assistant drafts sit in the thread, marked as sent by Shift. Take over on every row. |
| **Today** | Hours, the book (holds + confirmed), Start / Done, buffers, tour city, cancel. Outcall **Starting** opens the safety sheet if that kit is on. |
| **People** | Private CRM: flags above, notes, last number. Never a shared list. |
| **Me** | Work line plugs (native / SIM / Twilio key / Shift number), assistant on/off, intake page, rate-card text the bot may quote, safety (outcall kit lives here), hours, privacy, type size, language, help. |

**Not in the bar:** analytics gardens, discover clients, maps, payments, a mail client, “community alerts,” a live-location dashboard.

Replies are SMS. Calls are calls. Shift should feel like Messages and Phone with a front desk, not like a CRM website.

## Layout / UI (for B C to argue with)

This is a straw layout, not code. Fight it in this section. Interactive mock: [Shift layout strawman](https://cursor.com/canvas/store-ce478208-7d52-413f-93cc-b79ca460ad59/5d24b61f-6e3d-4499-932f-53427ea5eff9).

**Home (locked with B C, 14 Dec 2026).** Inbox-first: the app opens on threads. Four tabs: Inbox / Today / People / Me. Thumb strip **Off | On / In session** plus **Desk on/off**. Do **not** add a Safety tab (that becomes a panic button on a shared phone). Do **not** add a Map tab. Do not merge Today into Inbox: Start / Done, buffers, and tour city stay on Today.

**Assistant vs inbox (proposed lock).** Assistant is not its own screen. Threads stay one list. Desk **sends**, then they **Take over**. Desk-sent SMS get a small “Shift sent” mark. **Take over** is a fat button on the thread. No second “approve every draft” inbox. Optional later, as a Me toggle only: hold the first outbound on an unknown number. Needs you = exceptions only when the desk is on; when the desk is off, Needs you is the old “real texts on top.”

**Safety start screen (outcall / car).** On **Starting → outcall**, if the kit is on: a full-screen sheet, one column, large type — Where (neighborhood/hotel/area), How long, Notes, **Live location to [name]** toggle (off), **Send to [name]**, then the session starts. PIN is **not** asked here (that is for Done). Car: same sheet with a huge **Skip safety**. Incall Starting: **no** where-field, **no** live location. Done on an armed outcall: “Enter I’m-done PIN” before aftercare. Wrong PIN: stay on that pad; do not show the failsafe copy to whoever is holding the phone.

**Cover.** Decoy still looks like hours on/off. The safety sheet must not appear on the lock screen or as “outcall to Marriott.” Notification: “Timer on,” never the area string.

---

## Onboarding (still short; assistant is a choice, not a wizard)

Age gate first: adult only. SkipTheGames listings start at 19. Shift does not allow under-18 accounts.

Four large steps, skippable except age:

1. **How do you work?** Meet / content / both / not sure. Hides the wrong furniture.
2. **When are you On?** Days, evenings, nights, or I’ll tap it. Sets quiet hours + default auto-reply.
3. **Work line you already have:** This SIM / texts on this phone / **I have a Twilio number** (paste key + From) / get a new number to copy onto the ad. Screenshot of the SkipTheGames phone field. We do not log into SkipTheGames.
4. **Front desk:** **Let Shift reply and book** (recommended) vs **I’ll handle texts**. One sentence: you can take over any thread. Safety check-in is **not** in this step (Me, later, opt-in).

Living-situation chips stay optional and only flip defaults (decoy, PIN, hide incall, language, font). None ask for a child’s name, an address, or a partner’s number.

**Voice path:** “When do you work, do you meet, and should Shift answer texts?” Then read back hours, the work number, and assistant on/off.

Email is not in onboarding. Safety timer is not in onboarding.

---

## Automatic vs optional

**On when they leave assistant on (no extra taps per text):**

- Classify inbound SMS/calls on the plugged-in work line  
- Reply + intake link for likely-real new clients  
- Park waste, IOU/pay-later, wrong-type, one-ring  
- Offer only free slots (hours, buffers, tour, in-session)  
- Confirm SMS when a hold is accepted  
- Queue inbound during Off / In session so the next book survives  
- Load their CRM flags before offering a slot  

**On even if assistant is off:**

- Inbox of SMS + calls  
- Work line silent when Off or In session; auto-reply SMS  
- Default intake page they can send themselves  
- 30-minute in-person buffer (easy to off)  
- PIN, large type, dark/privacy, no lock-screen previews  
- Meet vs content furniture  

**Off until they choose it:**

- Safety check-in / trusted contact (per incall, outcall, car)  
- Outcall/car kit: live location to trusted contact, start packet, I’m-done PIN (never default, never onboarding)  
- Waitlist auto-offer after a cancel  
- Confirm-an-hour-before  
- Email forwarding of site-relayed SkipTheGames mail  
- Republish countdown, touring dates UI beyond a single city  
- Decoy icon, second PIN, extra language pack  
- Voice extras  
- Money notes  
- Twilio voice forward vs “missed call only”  

If a feature needs a lecture, it is optional. If it saves a real new client while they are busy, it is automatic **when the desk is on**.

---

## Income levers (still no spreadsheet)

1. **Never miss a real new client** — unknown + booking-shaped texts cannot auto-park; Off / In session still queues them; assistant answers with intake instead of silence.  
2. **The next book survives this session** — silence + auto-reply + no double-book + aftercare already sorted.  
3. **Unpaid labor dies** — screening once via link; hagglers and IOUs get a template, not a custom essay.  
4. **High-payers are findable** — private flag; they do not sit under “you up?”  
5. **Flakes and fake-bills do not get a second free shot** — private flags, not a public list.  
6. **Hours actually worked are protected** — quiet hours on the work line. Burnout is an income problem.  
7. **Tour leftover ads stop confusing people** — stop reminder when the city date ends.  
8. **Rest is cheap** — Off until a date, assistant off, ads can wait; existing threads get one honest auto-text.

We do not nag them to post while they are Off. If Shift is paid later, charge for the work number, Twilio seat, or extra lines — not for the right to rest or to turn the bot off.

---

## What we refuse to build

Companion ops tool. Not a marketplace. Not a crime kit.

- In-person **pay, escrow, or “book a date” checkout**  
- Public **client blacklists**, john lists, scraped IDs, or “bad john” maps  
- **ID warehouses** — no storing government IDs for screening “at scale”  
- **Minors** in any form, including “age play” adjacent UI. Real age gate.  
- Crime how-to: sting detectors, spoofed location, “how to hide,” how to pass a fake bill, how to dodge police  
- Mass-contact, scraped phones, auto-dialers, tools that make unwanted contact easier  
- Deepfakes, face-swap “discreet photos,” posting someone else’s pictures  
- Safety theater: Shift watching providers on a map, live location **to clients**, public maps, badges that claim a meet is safe. Opt-in live location to a **trusted contact** is the exception, not a tracking product.  
- Logging into SkipTheGames **as** the user. Remind and guide; do not take their password  
- Forcing a **SkipTheGames login email** change  
- Dark patterns: nagging them to post on a break; a bot they cannot take over or turn off  

---

## How this maps to the old idea list

| Prior idea | Where it lives now |
| --- | --- |
| Three-button planner | Cover + low-tech path (assistant off) |
| Unified inbox / black book | Inbox + People CRM flags |
| Auto-triage | Assistant classify + Parked; never bury a real new client |
| Screening templates | Intake page; assistant sends the link first |
| Calendar + quiet hours | Today is the book: no double-book, buffers, cancels, touring |
| Work line | Native SMS / dual-SIM / **existing Twilio key** / optional new number |
| Safety check-in | Opt-in; outcall/car kit = packet + PIN + live location to trusted contact only; incall has no live location by default |
| Private tags | Provider-entered CRM; not a public list |
| Site email | Optional later; never change STG login email |
| Smart assistant | Optional front desk: reply, screen, book, park; human override always |

Shift is the daily ops desk on the work phone. SkipTheGames stays the bulletin board.
