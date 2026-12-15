package app.shift.desk

import app.shift.model.Bucket

/**
 * Rules win over the model for hard rails:
 * booked stays booked; the model cannot park a thread the rules did not park
 * (so booking-shaped unknowns stay Needs you). Send is capped; blank model
 * text falls back to the rules SMS.
 */
fun guardModelPlan(rules: DeskPlan, model: DeskPlan?): DeskPlan {
    if (model == null) return rules
    val bucket = when {
        rules.bucket == Bucket.OnTheBook -> Bucket.OnTheBook
        rules.bucket != Bucket.Parked && model.bucket == Bucket.Parked -> rules.bucket
        else -> model.bucket
    }
    val send = model.send.trim().take(480).ifBlank { rules.send }
    return DeskPlan(bucket = bucket, send = send, reason = model.reason ?: rules.reason)
}

fun bucketWireName(bucket: Bucket): String = when (bucket) {
    Bucket.NeedsYou -> "needs_you"
    Bucket.Waiting -> "waiting"
    Bucket.OnTheBook -> "booked"
    Bucket.Parked -> "parked"
}

fun parseBucket(raw: String): Bucket? = when (raw.trim().lowercase().replace(' ', '_')) {
    "needs_you", "needsyou", "needs" -> Bucket.NeedsYou
    "waiting" -> Bucket.Waiting
    "booked", "on_the_book", "onthebook" -> Bucket.OnTheBook
    "parked" -> Bucket.Parked
    else -> null
}
