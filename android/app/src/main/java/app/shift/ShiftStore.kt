package app.shift

import android.app.Application
import android.content.Context
import app.shift.desk.DeskPlan
import app.shift.desk.classify
import app.shift.desk.deskShouldSend
import app.shift.desk.polishWithKey
import app.shift.model.Bucket
import app.shift.model.Hold
import app.shift.model.LineState
import app.shift.model.Msg
import app.shift.model.PersonFlag
import app.shift.model.PersonThread
import app.shift.model.ShiftSnapshot
import app.shift.model.Tab
import app.shift.sms.SmsBridge
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

class ShiftStore(private val app: Application) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val prefs = app.getSharedPreferences("shift", Context.MODE_PRIVATE)
    private val _state = MutableStateFlow(
        ShiftSnapshot(
            ageOk = prefs.getBoolean("age_ok", false),
            deskOn = prefs.getBoolean("desk_on", true),
            assistantOn = prefs.getBoolean("assistant_on", true),
            hasAssistantKey = assistantKey().isNotBlank(),
            hours = prefs.getString("hours", "Hours 11–2 · 5–2") ?: "Hours 11–2 · 5–2",
            workNumberHint = SmsBridge.workNumberHint(app),
            smsGranted = SmsBridge.hasPermission(app),
            threads = sampleThreads(),
            holds = sampleHolds(),
        ),
    )
    val state: StateFlow<ShiftSnapshot> = _state.asStateFlow()

    fun start() {
        scope.launch {
            SmsBridge.inbound.collect { sms ->
                launch(Dispatchers.IO) { handleInbound(sms.from, sms.body, sms.at) }
            }
        }
    }

    fun acceptAge() {
        prefs.edit().putBoolean("age_ok", true).apply()
        _state.update { it.copy(ageOk = true) }
    }

    fun refreshSms(context: Context) {
        _state.update {
            it.copy(
                smsGranted = SmsBridge.hasPermission(context),
                workNumberHint = SmsBridge.workNumberHint(context),
            )
        }
    }

    fun setLine(line: LineState) = _state.update { it.copy(line = line) }
    fun setTab(tab: Tab) = _state.update { snap ->
        snap.copy(tab = tab, openThreadId = if (tab == Tab.Inbox) snap.openThreadId else null)
    }
    fun setInboxFilter(bucket: Bucket) = _state.update { it.copy(inboxFilter = bucket) }
    fun setDeskOn(on: Boolean) {
        prefs.edit().putBoolean("desk_on", on).apply()
        _state.update { it.copy(deskOn = on) }
    }
    fun setAssistantOn(on: Boolean) {
        prefs.edit().putBoolean("assistant_on", on).apply()
        _state.update { it.copy(assistantOn = on) }
    }
    fun setHours(hours: String) {
        prefs.edit().putString("hours", hours).apply()
        _state.update { it.copy(hours = hours) }
    }
    fun saveAssistantKey(key: String) {
        val trimmed = key.trim()
        if (trimmed.isBlank()) return
        prefs.edit().putString(KEY_ASSISTANT, trimmed).apply()
        _state.update { it.copy(hasAssistantKey = true) }
    }
    fun clearAssistantKey() {
        prefs.edit().remove(KEY_ASSISTANT).apply()
        _state.update { it.copy(hasAssistantKey = false) }
    }

    fun openThread(id: String) = _state.update { it.copy(openThreadId = id, tab = Tab.Inbox) }
    fun closeThread() = _state.update { it.copy(openThreadId = null) }

    fun muteDesk(threadId: String) = updateThread(threadId) { it.copy(deskMuted = true) }

    fun setFlags(threadId: String, flags: List<PersonFlag>) = updateThread(threadId) { it.copy(flags = flags) }

    fun sendYou(threadId: String, body: String, context: Context) {
        val text = body.trim()
        if (text.isBlank()) return
        val thread = _state.value.threads.firstOrNull { it.id == threadId } ?: return
        runCatching { SmsBridge.send(context, thread.phone, text) }
        append(
            threadId,
            Msg(uid("m"), incoming = false, body = text, at = now(), sentBy = "you"),
            nextBucket = if (thread.bucket == Bucket.OnTheBook) Bucket.OnTheBook else Bucket.Waiting,
        )
    }

    fun sendDeskNow(threadId: String, context: Context) {
        scope.launch(Dispatchers.IO) {
            val thread = _state.value.threads.firstOrNull { it.id == threadId } ?: return@launch
            val lastIn = thread.messages.lastOrNull { it.incoming }?.body ?: return@launch
            val plan = planWithOptionalModel(lastIn, thread)
            runCatching { SmsBridge.send(context, thread.phone, plan.send) }
            append(threadId, Msg(uid("m"), incoming = false, body = plan.send, at = now(), sentBy = "desk"))
        }
    }

    fun startSession() {
        val hold = _state.value.holds.firstOrNull()
        _state.update { it.copy(line = LineState.Session, activeHoldId = hold?.id, outcallOpen = false) }
    }

    fun openOutcall() = _state.update { it.copy(outcallOpen = true) }
    fun closeOutcall() = _state.update { it.copy(outcallOpen = false) }

    fun startOutcall(minutes: Int) {
        val until = now() + minutes * 60_000L
        val hold = Hold(uid("h"), "", "Outcall buffer", now(), until, "outcall")
        _state.update {
            it.copy(
                line = LineState.Session,
                holds = listOf(hold) + it.holds,
                activeHoldId = hold.id,
                outcallOpen = false,
                outcallNeedsPin = true,
            )
        }
    }

    fun endSession(pin: String?) {
        val needsPin = _state.value.outcallNeedsPin
        if (needsPin && pin != "0000") {
            _state.update { it.copy(pinError = true) }
            return
        }
        _state.update {
            it.copy(
                line = LineState.On,
                activeHoldId = null,
                outcallNeedsPin = false,
                pinError = false,
                pinOpen = false,
            )
        }
    }

    fun openPin() = _state.update { it.copy(pinOpen = true, pinError = false) }
    fun closePin() = _state.update { it.copy(pinOpen = false, pinError = false) }

    fun placeHold(threadId: String, startHour: Int, minutes: Int = 60) {
        val start = todayAt(startHour)
        val hold = Hold(uid("h"), threadId, "Hold", start, start + minutes * 60_000L, "incall")
        updateThread(threadId) { it.copy(bucket = Bucket.OnTheBook) }
        _state.update { it.copy(holds = it.holds + hold, tab = Tab.Today) }
    }

    private fun handleInbound(from: String, body: String, at: Long) {
        val snap = _state.value
        val existing = snap.threads.firstOrNull { samePhone(it.phone, from) }
        val threadId = existing?.id ?: uid("t")
        val flags = existing?.flags.orEmpty()
        val known = existing != null && (existing.name.isNotBlank() || existing.intakeDone)
        val muted = existing?.deskMuted == true
        val rules = classify(body, flags, known, existing?.intakeDone == true)
        val msg = Msg(uid("m"), incoming = true, body = body, at = at, sentBy = "them")
        if (existing == null) {
            val created = PersonThread(
                id = threadId,
                phone = from,
                name = "",
                bucket = rules.bucket,
                intakeDone = false,
                flags = emptyList(),
                notes = "",
                parkedReason = rules.reason,
                deskMuted = false,
                messages = listOf(msg),
            )
            _state.update {
                it.copy(
                    threads = listOf(created) + it.threads,
                    inboxFilter = rules.bucket,
                    lastInboundId = threadId,
                )
            }
        } else {
            append(threadId, msg, nextBucket = rules.bucket, parkedReason = rules.reason)
            _state.update { it.copy(inboxFilter = rules.bucket, lastInboundId = threadId) }
        }
        if (!deskShouldSend(snap.deskOn, snap.assistantOn, snap.line == LineState.Off, muted)) return
        val after = _state.value.threads.first { it.id == threadId }
        val plan = planWithOptionalModel(body, after, rules)
        if (plan.bucket != rules.bucket || plan.reason != rules.reason) {
            updateThread(threadId) { it.copy(bucket = plan.bucket, parkedReason = plan.reason) }
            _state.update { it.copy(inboxFilter = plan.bucket) }
        }
        runCatching { SmsBridge.send(app, after.phone, plan.send) }
        append(
            threadId,
            Msg(uid("m"), incoming = false, body = plan.send, at = now(), sentBy = "desk"),
        )
    }

    private fun planWithOptionalModel(
        body: String,
        thread: PersonThread,
        rules: DeskPlan = classify(
            body,
            thread.flags,
            thread.name.isNotBlank() || thread.intakeDone,
            thread.intakeDone,
        ),
    ): DeskPlan {
        val key = assistantKey()
        if (key.isBlank()) return rules
        return polishWithKey(key, rules, body, thread.flags) ?: rules
    }

    private fun assistantKey(): String = prefs.getString(KEY_ASSISTANT, "").orEmpty()

    private fun append(threadId: String, msg: Msg, nextBucket: Bucket? = null, parkedReason: String? = null) {
        updateThread(threadId) { t ->
            t.copy(
                messages = t.messages + msg,
                bucket = nextBucket ?: t.bucket,
                parkedReason = parkedReason ?: t.parkedReason,
            )
        }
    }

    private fun updateThread(threadId: String, fn: (PersonThread) -> PersonThread) {
        _state.update { snap ->
            snap.copy(threads = snap.threads.map { if (it.id == threadId) fn(it) else it })
        }
    }

    companion object {
        private const val KEY_ASSISTANT = "assistant_key"
    }
}

private fun uid(prefix: String) = "$prefix-${UUID.randomUUID().toString().take(8)}"
private fun now() = System.currentTimeMillis()
private fun samePhone(a: String, b: String) = a.filter { it.isDigit() }.takeLast(10) == b.filter { it.isDigit() }.takeLast(10)

private fun todayAt(hour: Int): Long {
    val cal = java.util.Calendar.getInstance()
    cal.set(java.util.Calendar.HOUR_OF_DAY, hour)
    cal.set(java.util.Calendar.MINUTE, 0)
    cal.set(java.util.Calendar.SECOND, 0)
    cal.set(java.util.Calendar.MILLISECOND, 0)
    if (cal.timeInMillis < System.currentTimeMillis() - 30 * 60_000) cal.add(java.util.Calendar.DAY_OF_YEAR, 1)
    return cal.timeInMillis
}

private fun sampleThreads(): List<PersonThread> {
    val t = now()
    fun ago(mins: Int) = t - mins * 60_000L
    fun m(incoming: Boolean, body: String, at: Long, by: String = if (incoming) "them" else "desk") =
        Msg(uid("m"), incoming, body, at, by, demo = true)
    return listOf(
        PersonThread(
            "sample_marcus", "312-555-0172", "Marcus", Bucket.NeedsYou, true, emptyList(),
            "Intake done. Wants 8pm incall, 1h.", null, false,
            listOf(
                m(true, "Hi, are you available tonight around 8? Incall.", ago(40)),
                m(false, "Thanks. Adult only. Here is the short form; I book from that, not chat. [intake]", ago(38)),
                m(true, "Form done. 8pm, 1 hour.", ago(20)),
            ),
        ),
        PersonThread(
            "sample_jay", "312-555-0108", "Jay", Bucket.OnTheBook, true,
            listOf(PersonFlag.Regular, PersonFlag.HighPayer),
            "Easy. Tips. Private note only.", null, false,
            listOf(
                m(true, "Same as last week? 4pm incall, 1h.", ago(90)),
                m(false, "Yes. Confirmed 4:00–5:00. Buffer after.", ago(88)),
            ),
        ),
        PersonThread(
            "sample_wait", "312-555-0199", "", Bucket.Waiting, false, emptyList(), "", null, false,
            listOf(
                m(true, "Are you free this evening? About an hour.", ago(55)),
                m(false, "Thanks. Adult only. Here is the short form; I book from that, not chat. [intake]", ago(54)),
            ),
        ),
        PersonThread(
            "sample_park", "312-555-0110", "Unknown", Bucket.Parked, false, emptyList(), "", "Empty hello", false,
            listOf(
                m(true, "you up?", ago(120)),
                m(false, "I book from the form; I don’t chat to book.", ago(119)),
            ),
        ),
        PersonThread(
            "sample_hag", "312-555-0144", "", Bucket.Parked, false, listOf(PersonFlag.Haggler), "", "Haggling", false,
            listOf(
                m(true, "what’s your lowest", ago(60 * 24 * 2)),
                m(false, "I don’t haggle. Rates are on the form.", ago(60 * 24 * 2 - 1)),
            ),
        ),
        PersonThread(
            "sample_dnb", "312-555-0166", "Do-not-book", Bucket.Parked, true,
            listOf(PersonFlag.FakeBill, PersonFlag.DoNotBook),
            "Your tag. Not a shared list.", "Do-not-book", false,
            listOf(m(true, "You around?", ago(60 * 24 * 40))),
        ),
    )
}

private fun sampleHolds(): List<Hold> {
    val start = todayAt(16)
    return listOf(Hold("hold_jay", "sample_jay", "Jay · incall", start, start + 60 * 60_000L, "incall"))
}
