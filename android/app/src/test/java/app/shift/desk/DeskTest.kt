package app.shift.desk

import app.shift.model.Bucket
import app.shift.model.PersonFlag
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DeskTest {
    @Test
    fun emptyHelloParks() {
        val plan = classify("you up?", emptyList(), known = false, intakeDone = false)
        assertEquals(Bucket.Parked, plan.bucket)
        assertEquals("Empty hello", plan.reason)
    }

    @Test
    fun haggleParks() {
        val plan = classify("what’s your lowest", listOf(PersonFlag.Haggler), known = false, intakeDone = false)
        assertEquals(Bucket.Parked, plan.bucket)
    }

    @Test
    fun unknownBookingNeedsYou() {
        val plan = classify("Are you available tonight around 8? Incall.", emptyList(), known = false, intakeDone = false)
        assertEquals(Bucket.NeedsYou, plan.bucket)
        assertEquals("Possible new client", plan.reason)
    }

    @Test
    fun doNotBookAlwaysParks() {
        val plan = classify("You around?", listOf(PersonFlag.DoNotBook), known = true, intakeDone = true)
        assertEquals(Bucket.Parked, plan.bucket)
        assertEquals("Do-not-book", plan.reason)
    }

    @Test
    fun highPayerNeverAutoParks() {
        val plan = classify("you up?", listOf(PersonFlag.HighPayer), known = true, intakeDone = true)
        assertEquals(Bucket.NeedsYou, plan.bucket)
        assertFalse(looksBooking("you up?"))
        assertTrue(looksEmpty("you up?"))
    }

    @Test
    fun modelCannotParkBookingShapedUnknown() {
        val rules = classify(
            "Are you available tonight around 8? Incall.",
            emptyList(),
            known = false,
            intakeDone = false,
        )
        val guarded = guardModelPlan(
            rules,
            DeskPlan(Bucket.Parked, "go away", "model park"),
        )
        assertEquals(Bucket.NeedsYou, guarded.bucket)
        assertEquals("go away", guarded.send)
    }

    @Test
    fun bookedStaysBooked() {
        val rules = DeskPlan(Bucket.OnTheBook, "Confirmed.", null)
        val guarded = guardModelPlan(rules, DeskPlan(Bucket.Waiting, "later", null))
        assertEquals(Bucket.OnTheBook, guarded.bucket)
    }

    @Test
    fun blankModelSendKeepsRules() {
        val rules = DeskPlan(Bucket.NeedsYou, "intake", null)
        val guarded = guardModelPlan(rules, DeskPlan(Bucket.NeedsYou, "  ", null))
        assertEquals("intake", guarded.send)
    }

    @Test
    fun nullModelKeepsRules() {
        val rules = DeskPlan(Bucket.Parked, "I don’t haggle. Rates are on the form.", "Haggling")
        assertEquals(rules, guardModelPlan(rules, null))
    }

    @Test
    fun deskOffAndTakeOverSkipSend() {
        assertTrue(deskShouldSend(deskOn = true, assistantOn = true, lineOff = false, muted = false))
        assertFalse(deskShouldSend(deskOn = false, assistantOn = true, lineOff = false, muted = false))
        assertFalse(deskShouldSend(deskOn = true, assistantOn = true, lineOff = false, muted = true))
        assertFalse(deskShouldSend(deskOn = true, assistantOn = true, lineOff = true, muted = false))
        assertFalse(deskShouldSend(deskOn = true, assistantOn = false, lineOff = false, muted = false))
    }

    @Test
    fun parseModelJson() {
        val plan = parseModelContent("""{"bucket":"needs_you","send":"Thanks. Adult only.","reason":"new"}""")
        assertEquals(Bucket.NeedsYou, plan?.bucket)
        assertEquals("Thanks. Adult only.", plan?.send)
    }

    @Test
    fun modelSendIsCapped() {
        val long = "x".repeat(600)
        val guarded = guardModelPlan(
            DeskPlan(Bucket.NeedsYou, "intake", null),
            DeskPlan(Bucket.NeedsYou, long, null),
        )
        assertEquals(480, guarded.send.length)
    }
}
