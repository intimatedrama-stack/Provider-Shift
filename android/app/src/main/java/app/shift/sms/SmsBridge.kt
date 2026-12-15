package app.shift.sms

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SmsManager
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow

data class InboundSms(val from: String, val body: String, val at: Long = System.currentTimeMillis())

object SmsBridge {
    private val inboundFlow = MutableSharedFlow<InboundSms>(extraBufferCapacity = 64)
    val inbound: SharedFlow<InboundSms> = inboundFlow.asSharedFlow()

    fun emit(from: String, body: String) {
        inboundFlow.tryEmit(InboundSms(normalizePhone(from), body.trim()))
    }

    fun hasPermission(context: Context): Boolean {
        val needed = listOf(
            Manifest.permission.RECEIVE_SMS,
            Manifest.permission.READ_SMS,
            Manifest.permission.SEND_SMS,
        )
        return needed.all { ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED }
    }

    fun workNumberHint(context: Context): String {
        val tel = context.getSystemService(TelephonyManager::class.java)
        val n = runCatching { tel?.line1Number }.getOrNull().orEmpty().trim()
        return if (n.isNotBlank()) normalizePhone(n) else "this SIM"
    }

    fun send(context: Context, to: String, body: String) {
        val manager = smsManager(context)
        val dest = to.filter { it.isDigit() || it == '+' }
        require(dest.length >= 7) { "Need a real number to send on this SIM" }
        val parts = manager.divideMessage(body)
        if (parts.size == 1) {
            manager.sendTextMessage(dest, null, body, null, null)
        } else {
            manager.sendMultipartTextMessage(dest, null, parts, null, null)
        }
    }

    private fun smsManager(context: Context): SmsManager {
        @Suppress("DEPRECATION")
        val fallback = SmsManager.getDefault()
        if (Build.VERSION.SDK_INT >= 31) {
            val subId = SubscriptionManager.getDefaultSmsSubscriptionId()
            val base = context.getSystemService(SmsManager::class.java) ?: return fallback
            if (subId == SubscriptionManager.INVALID_SUBSCRIPTION_ID) return fallback
            return base.createForSubscriptionId(subId)
        }
        return fallback
    }
}

fun normalizePhone(raw: String): String {
    val digits = raw.filter { it.isDigit() }
    if (digits.length == 11 && digits.startsWith("1")) {
        val rest = digits.drop(1)
        return "${rest.take(3)}-${rest.drop(3).take(3)}-${rest.takeLast(4)}"
    }
    if (digits.length == 10) {
        return "${digits.take(3)}-${digits.drop(3).take(3)}-${digits.takeLast(4)}"
    }
    return raw.trim()
}
