package app.shift.desk

import app.shift.model.PersonFlag
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

private const val OPENAI_CHAT = "https://api.openai.com/v1/chat/completions"
private const val MODEL = "gpt-4o-mini"

/**
 * Calls the provider from this phone using the Me key. Never logs the key.
 * Returns null on any failure so rules still send.
 */
fun polishWithKey(
    apiKey: String,
    rules: DeskPlan,
    inbound: String,
    flags: List<PersonFlag>,
): DeskPlan? {
    val key = apiKey.trim()
    if (key.isEmpty()) return null
    return runCatching {
        val parsed = completeChat(key, rules, inbound, flags) ?: return null
        guardModelPlan(rules, parsed)
    }.getOrNull()
}

internal fun parseModelContent(content: String): DeskPlan? {
    val json = runCatching { JSONObject(content.trim().removePrefix("```json").removePrefix("```").trim()) }.getOrNull()
        ?: return extractLoose(content)
    val bucket = parseBucket(json.optString("bucket")) ?: return null
    val send = json.optString("send").trim()
    val reason = json.optString("reason").trim().ifBlank { null }
    return DeskPlan(bucket = bucket, send = send, reason = reason)
}

private fun extractLoose(content: String): DeskPlan? {
    val bucket = Regex("\"bucket\"\\s*:\\s*\"([^\"]+)\"").find(content)?.groupValues?.get(1)?.let(::parseBucket)
        ?: return null
    val send = Regex("\"send\"\\s*:\\s*\"((?:\\\\.|[^\"\\\\])*)\"")
        .find(content)
        ?.groupValues
        ?.get(1)
        ?.replace("\\n", "\n")
        ?.replace("\\\"", "\"")
        ?.replace("\\\\", "\\")
        .orEmpty()
    return DeskPlan(bucket, send)
}

private fun completeChat(
    apiKey: String,
    rules: DeskPlan,
    inbound: String,
    flags: List<PersonFlag>,
): DeskPlan? {
    val body = JSONObject()
        .put("model", MODEL)
        .put("temperature", 0)
        .put("response_format", JSONObject().put("type", "json_object"))
        .put(
            "messages",
            JSONArray()
                .put(
                    JSONObject()
                        .put("role", "system")
                        .put(
                            "content",
                            "You screen SMS for an adult classifieds provider's desk. " +
                                "Reply JSON only: {\"bucket\":\"needs_you|waiting|booked|parked\",\"send\":\"sms\",\"reason\":\"short\"}. " +
                                "send is the SMS the desk will text (max 480 chars). " +
                                "Do not park a booking-shaped unknown; those stay needs_you. " +
                                "Do not haggle. Do not chat to book. Unknowns get a short intake SMS. " +
                                "Rules already chose bucket ${bucketWireName(rules.bucket)}; prefer that unless the text is clearly empty, hostile, or haggling.",
                        ),
                )
                .put(
                    JSONObject()
                        .put("role", "user")
                        .put(
                            "content",
                            JSONObject()
                                .put("inbound", inbound.take(800))
                                .put("rules_bucket", bucketWireName(rules.bucket))
                                .put("rules_send", rules.send)
                                .put("flags", flags.joinToString(",") { it.name.lowercase() })
                                .toString(),
                        ),
                ),
        )
    val conn = (URL(OPENAI_CHAT).openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = 8_000
        readTimeout = 12_000
        doOutput = true
        setRequestProperty("Authorization", "Bearer $apiKey")
        setRequestProperty("Content-Type", "application/json")
        setRequestProperty("Accept", "application/json")
    }
    try {
        conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val raw = stream?.bufferedReader()?.readText().orEmpty()
        if (code !in 200..299) return null
        val content = JSONObject(raw)
            .optJSONArray("choices")
            ?.optJSONObject(0)
            ?.optJSONObject("message")
            ?.optString("content")
            .orEmpty()
        if (content.isBlank()) return null
        return parseModelContent(content)
    } finally {
        conn.disconnect()
    }
}
