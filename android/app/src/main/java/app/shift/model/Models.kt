package app.shift.model

enum class LineState { Off, On, Session }

enum class Tab { Inbox, Today, People, Me }

enum class Bucket { NeedsYou, Waiting, OnTheBook, Parked }

enum class PersonFlag { Regular, HighPayer, Pushy, Haggler, Iou, FakeBill, DoNotBook }

data class Msg(
    val id: String,
    val incoming: Boolean,
    val body: String,
    val at: Long,
    val sentBy: String,
    val demo: Boolean = false,
)

data class PersonThread(
    val id: String,
    val phone: String,
    val name: String,
    val bucket: Bucket,
    val intakeDone: Boolean,
    val flags: List<PersonFlag>,
    val notes: String,
    val parkedReason: String?,
    val deskMuted: Boolean,
    val messages: List<Msg>,
)

data class Hold(
    val id: String,
    val threadId: String,
    val label: String,
    val startAt: Long,
    val endAt: Long,
    val kind: String,
)

data class ShiftSnapshot(
    val line: LineState = LineState.Off,
    val deskOn: Boolean = true,
    val tab: Tab = Tab.Inbox,
    val inboxFilter: Bucket = Bucket.NeedsYou,
    val hours: String = "Hours 11–2 · 5–2",
    val assistantOn: Boolean = true,
    val hasAssistantKey: Boolean = false,
    val workNumberHint: String = "this SIM",
    val threads: List<PersonThread> = emptyList(),
    val holds: List<Hold> = emptyList(),
    val ageOk: Boolean = false,
    val smsGranted: Boolean = false,
    val openThreadId: String? = null,
    val lastInboundId: String? = null,
    val outcallOpen: Boolean = false,
    val outcallNeedsPin: Boolean = false,
    val pinOpen: Boolean = false,
    val pinError: Boolean = false,
    val activeHoldId: String? = null,
)
