package app.shift.desk

import app.shift.model.Bucket
import app.shift.model.PersonFlag
import app.shift.model.PersonThread

data class DeskPlan(val bucket: Bucket, val send: String, val reason: String? = null)

private val emptyHello = Regex("^(hi|hey|hello|yo|sup|you up\\??)\\s*[.!?]*$", RegexOption.IGNORE_CASE)
private val haggle = Regex("lowest|discount|cheaper|negotiate|haggle", RegexOption.IGNORE_CASE)
private val iou = Regex("iou|pay later|tab|owe you", RegexOption.IGNORE_CASE)
private val hostile = Regex("bitch|stupid|fuck you|kill yourself", RegexOption.IGNORE_CASE)
private val booking = Regex(
    "tonight|available|hour|incall|outcall|book|appointment|pm|am|free",
    RegexOption.IGNORE_CASE,
)

fun looksEmpty(body: String) = emptyHello.matches(body.trim())
fun looksHaggle(body: String) = haggle.containsMatchIn(body)
fun looksIou(body: String) = iou.containsMatchIn(body)
fun looksHostile(body: String) = hostile.containsMatchIn(body)
fun looksBooking(body: String) = booking.containsMatchIn(body)

fun deskShouldSend(deskOn: Boolean, assistantOn: Boolean, lineOff: Boolean, muted: Boolean): Boolean {
    return deskOn && assistantOn && !lineOff && !muted
}

fun classify(body: String, flags: List<PersonFlag>, known: Boolean, intakeDone: Boolean): DeskPlan {
    val sendIntake = "Thanks. Adult only. Here is the short form; I book from that, not chat. [intake]"
    val sendHold = "I can hold that. Confirm on the form if you have not already."
    when {
        flags.contains(PersonFlag.DoNotBook) ->
            return DeskPlan(Bucket.Parked, "I am not booking.", "Do-not-book")
        flags.contains(PersonFlag.FakeBill) ->
            return DeskPlan(Bucket.Parked, "I am not booking.", "Fake-bill")
        looksIou(body) || flags.contains(PersonFlag.Iou) && looksIou(body) ->
            return DeskPlan(Bucket.Parked, "I don’t take IOUs.", "IOU / pay-later")
        flags.contains(PersonFlag.HighPayer) ->
            return DeskPlan(Bucket.NeedsYou, if (intakeDone) sendHold else sendIntake, "High-payer")
        looksHostile(body) || flags.contains(PersonFlag.Pushy) ->
            return DeskPlan(Bucket.Parked, "I don’t book that way.", "Power-trip")
        flags.contains(PersonFlag.Haggler) || (looksHaggle(body) && !looksBooking(body)) ->
            return DeskPlan(Bucket.Parked, "I don’t haggle. Rates are on the form.", "Haggling")
        looksEmpty(body) ->
            return DeskPlan(Bucket.Parked, "I book from the form; I don’t chat to book.", "Empty hello")
        !known && looksBooking(body) ->
            return DeskPlan(Bucket.NeedsYou, sendIntake, "Possible new client")
        intakeDone && looksBooking(body) ->
            return DeskPlan(Bucket.NeedsYou, sendHold)
        else ->
            return DeskPlan(Bucket.NeedsYou, sendIntake)
    }
}

fun label(thread: PersonThread): String =
    thread.name.ifBlank { thread.phone }

fun bucketLabel(bucket: Bucket): String = when (bucket) {
    Bucket.NeedsYou -> "Needs you"
    Bucket.Waiting -> "Waiting"
    Bucket.OnTheBook -> "On the book"
    Bucket.Parked -> "Parked"
}

fun flagLabel(flag: PersonFlag): String = when (flag) {
    PersonFlag.Regular -> "regular"
    PersonFlag.HighPayer -> "high-payer"
    PersonFlag.Pushy -> "pushy"
    PersonFlag.Haggler -> "haggler"
    PersonFlag.Iou -> "IOU"
    PersonFlag.FakeBill -> "fake-bill"
    PersonFlag.DoNotBook -> "do-not-book"
}
