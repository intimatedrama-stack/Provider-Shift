package app.shift.ui

import android.app.Activity
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.shift.ShiftStore
import app.shift.desk.bucketLabel
import app.shift.desk.flagLabel
import app.shift.desk.label
import app.shift.model.Bucket
import app.shift.model.LineState
import app.shift.model.PersonFlag
import app.shift.model.PersonThread
import app.shift.model.ShiftSnapshot
import app.shift.model.Tab
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun ShiftRoot(snap: ShiftSnapshot, store: ShiftStore, onRequestSms: () -> Unit) {
    ShiftTheme {
        Box(
            Modifier
                .fillMaxSize()
                .background(ShiftBg)
                .statusBarsPadding()
                .navigationBarsPadding(),
        ) {
            when {
                !snap.ageOk -> AgeGate(onYes = store::acceptAge)
                snap.openThreadId != null -> {
                    val thread = snap.threads.firstOrNull { it.id == snap.openThreadId }
                    if (thread == null) store.closeThread()
                    else ThreadScreen(snap, thread, store)
                }
                else -> DeskScreen(snap, store, onRequestSms)
            }
            if (snap.outcallOpen) OutcallSheet(store)
            if (snap.pinOpen) PinSheet(snap, store)
        }
    }
}

@Composable
private fun AgeGate(onYes: () -> Unit) {
    val context = LocalContext.current
    Column(
        Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text("Shift", style = TextStyle(fontSize = 22.sp, fontWeight = FontWeight.SemiBold, color = ShiftInk))
        Spacer(Modifier.height(12.dp))
        Text("Adults only. Confirm you are 18 or older to use this phone.", color = ShiftMuted, fontSize = 15.sp)
        Spacer(Modifier.height(24.dp))
        FatButton("I am 18 or older", onClick = onYes)
        Spacer(Modifier.height(12.dp))
        GhostButton("Leave") {
            (context as? Activity)?.finish()
        }
    }
}

@Composable
private fun DeskScreen(snap: ShiftSnapshot, store: ShiftStore, onRequestSms: () -> Unit) {
    Column(Modifier.fillMaxSize()) {
        Column(Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Shift", fontWeight = FontWeight.SemiBold, fontSize = 18.sp, color = ShiftInk)
                Text(snap.hours, fontSize = 13.sp, color = ShiftMuted)
            }
            Spacer(Modifier.height(12.dp))
            LineStrip(snap.line, store::setLine)
            Spacer(Modifier.height(8.dp))
            DeskStrip(snap.deskOn, store::setDeskOn)
            if (!snap.smsGranted) {
                Spacer(Modifier.height(8.dp))
                Text(
                    "Allow SMS so this SIM is the work line. Not a browser, not a PWA.",
                    color = ShiftDanger,
                    fontSize = 13.sp,
                    modifier = Modifier.clickable(onClick = onRequestSms),
                )
            }
        }
        Box(Modifier.weight(1f)) {
            when (snap.tab) {
                Tab.Inbox -> InboxPane(snap, store)
                Tab.Today -> TodayPane(snap, store)
                Tab.People -> PeoplePane(snap, store)
                Tab.Me -> MePane(snap, store, onRequestSms)
            }
        }
        if (snap.tab == Tab.Inbox || snap.tab == Tab.Today) {
            StartDoneBar(snap, store)
        }
        TabBar(snap.tab, store::setTab)
    }
}

@Composable
private fun LineStrip(line: LineState, onChange: (LineState) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(ShiftFill)
            .padding(3.dp),
    ) {
        LineState.entries.forEach { state ->
            val selected = line == state
            val title = when (state) {
                LineState.Off -> "Off"
                LineState.On -> "On"
                LineState.Session -> "In session"
            }
            Box(
                Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(6.dp))
                    .background(if (selected) ShiftBg else androidx.compose.ui.graphics.Color.Transparent)
                    .clickable { onChange(state) }
                    .padding(vertical = 8.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(title, fontSize = 13.sp, fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal, color = ShiftInk)
            }
        }
    }
}

@Composable
private fun DeskStrip(on: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text("Desk", fontSize = 13.sp, color = ShiftMuted)
        Row(
            Modifier
                .clip(RoundedCornerShape(8.dp))
                .background(ShiftFill)
                .padding(3.dp),
        ) {
            listOf(false to "Off", true to "On").forEach { (value, title) ->
                val selected = on == value
                Text(
                    title,
                    fontSize = 13.sp,
                    color = ShiftInk,
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(if (selected) ShiftBg else androidx.compose.ui.graphics.Color.Transparent)
                        .clickable { onChange(value) }
                        .padding(horizontal = 14.dp, vertical = 6.dp),
                )
            }
        }
    }
}

@Composable
private fun InboxPane(snap: ShiftSnapshot, store: ShiftStore) {
    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp),
        ) {
            Bucket.entries.forEach { bucket ->
                val n = snap.threads.count { it.bucket == bucket }
                val selected = snap.inboxFilter == bucket
                Column(
                    Modifier
                        .weight(1f)
                        .clickable { store.setInboxFilter(bucket) }
                        .padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        bucketLabel(bucket),
                        fontSize = 11.sp,
                        color = if (selected) ShiftAccent else ShiftMuted,
                        fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                    )
                    Text("$n", fontSize = 13.sp, color = ShiftInk)
                }
            }
        }
        val rows = snap.threads.filter { it.bucket == snap.inboxFilter }
        if (rows.isEmpty()) {
            Text("Nothing here.", color = ShiftMuted, fontSize = 14.sp, modifier = Modifier.padding(16.dp))
        } else {
            LazyColumn {
                items(rows, key = { it.id }) { thread ->
                    val last = thread.messages.lastOrNull()
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clickable { store.openThread(thread.id) }
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                    ) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(label(thread), fontWeight = FontWeight.Medium, fontSize = 15.sp, color = ShiftInk)
                            Text(whenStamp(last?.at ?: 0L), fontSize = 12.sp, color = ShiftMuted)
                        }
                        Text(last?.body ?: "", fontSize = 13.sp, color = ShiftMuted, maxLines = 2)
                    }
                }
            }
        }
    }
}

@Composable
private fun ThreadScreen(snap: ShiftSnapshot, thread: PersonThread, store: ShiftStore) {
    val context = LocalContext.current
    val draft = remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("Back", color = ShiftAccent, fontSize = 14.sp, modifier = Modifier.clickable { store.closeThread() })
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                Text(label(thread), fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                Text(thread.phone, fontSize = 12.sp, color = ShiftMuted)
            }
        }
        LazyColumn(
            Modifier
                .weight(1f)
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(thread.messages, key = { it.id }) { msg ->
                val mine = !msg.incoming
                Column(Modifier.fillMaxWidth(), horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
                    Box(
                        Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (mine) ShiftAccent else ShiftFill)
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        Text(msg.body, color = if (mine) androidx.compose.ui.graphics.Color.White else ShiftInk, fontSize = 14.sp)
                    }
                    val who = when {
                        msg.incoming -> "them"
                        msg.sentBy == "desk" -> "assistant"
                        else -> "you"
                    }
                    Text(who, fontSize = 11.sp, color = ShiftMuted)
                }
            }
        }
        if (thread.messages.any { it.sentBy == "desk" } && !thread.deskMuted) {
            GhostButton("Take over") { store.muteDesk(thread.id) }
        }
        Row(
            Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(8.dp))
                    .background(ShiftFill)
                    .padding(12.dp),
            ) {
                BasicTextField(
                    value = draft.value,
                    onValueChange = { draft.value = it },
                    textStyle = TextStyle(color = ShiftInk, fontSize = 15.sp),
                    cursorBrush = SolidColor(ShiftAccent),
                    modifier = Modifier.fillMaxWidth(),
                    decorationBox = { inner ->
                        if (draft.value.isEmpty()) Text("Reply on this SIM", color = ShiftMuted, fontSize = 15.sp)
                        inner()
                    },
                )
            }
            Spacer(Modifier.width(8.dp))
            Text(
                "Send",
                color = ShiftAccent,
                fontWeight = FontWeight.Medium,
                modifier = Modifier.clickable {
                    store.sendYou(thread.id, draft.value, context)
                    draft.value = ""
                },
            )
        }
        if (snap.deskOn && !thread.deskMuted) {
            Text(
                "Send desk reply",
                color = ShiftMuted,
                fontSize = 13.sp,
                modifier = Modifier
                    .padding(horizontal = 16.dp, vertical = 4.dp)
                    .clickable { store.sendDeskNow(thread.id, context) },
            )
        }
        StartDoneBar(snap, store)
    }
}

@Composable
private fun TodayPane(snap: ShiftSnapshot, store: ShiftStore) {
    Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp)) {
        Text("Today", fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
        Spacer(Modifier.height(8.dp))
        if (snap.holds.isEmpty()) {
            Text("No holds. Booked threads land here.", color = ShiftMuted, fontSize = 14.sp)
        }
        snap.holds.forEach { hold ->
            Column(
                Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp)
                    .clickable { if (hold.threadId.isNotBlank()) store.openThread(hold.threadId) },
            ) {
                Text(hold.label, fontWeight = FontWeight.Medium)
                Text("${clock(hold.startAt)}–${clock(hold.endAt)} · ${hold.kind}", fontSize = 13.sp, color = ShiftMuted)
            }
        }
        snap.threads.filter { it.bucket == Bucket.NeedsYou && it.intakeDone }.firstOrNull()?.let { thread ->
            Spacer(Modifier.height(16.dp))
            GhostButton("Hold ${label(thread)} at 8") { store.placeHold(thread.id, 20) }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PeoplePane(snap: ShiftSnapshot, store: ShiftStore) {
    LazyColumn(Modifier.padding(16.dp)) {
        items(snap.threads, key = { it.id }) { thread ->
            Column(
                Modifier
                    .fillMaxWidth()
                    .clickable { store.openThread(thread.id) }
                    .padding(vertical = 10.dp),
            ) {
                Text(label(thread), fontWeight = FontWeight.Medium)
                Text(
                    thread.flags.joinToString(" · ") { flagLabel(it) }.ifBlank { "no flags" },
                    fontSize = 13.sp,
                    color = ShiftMuted,
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    PersonFlag.entries.forEach { flag ->
                        val on = thread.flags.contains(flag)
                        Text(
                            flagLabel(flag),
                            fontSize = 11.sp,
                            color = if (on) ShiftAccent else ShiftMuted,
                            modifier = Modifier.clickable {
                                val next = if (on) thread.flags - flag else thread.flags + flag
                                store.setFlags(thread.id, next)
                            },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun MePane(snap: ShiftSnapshot, store: ShiftStore, onRequestSms: () -> Unit) {
    val hours = remember(snap.hours) { mutableStateOf(snap.hours) }
    val key = remember { mutableStateOf("") }
    Column(
        Modifier
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
    ) {
        Text("Me", fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
        Spacer(Modifier.height(12.dp))
        Text("Work line", fontSize = 13.sp, color = ShiftMuted)
        Text(snap.workNumberHint, fontSize = 15.sp)
        Text(
            if (snap.smsGranted) "This SIM sends and receives. Native SMS — not Chrome, not a PWA."
            else "SMS permission needed for this SIM.",
            fontSize = 13.sp,
            color = if (snap.smsGranted) ShiftMuted else ShiftDanger,
            modifier = Modifier.clickable(onClick = onRequestSms),
        )
        Spacer(Modifier.height(16.dp))
        Text("Cover", fontSize = 13.sp, color = ShiftMuted)
        Box(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(ShiftFill)
                .padding(12.dp),
        ) {
            BasicTextField(
                value = hours.value,
                onValueChange = {
                    hours.value = it
                    store.setHours(it)
                },
                textStyle = TextStyle(color = ShiftInk, fontSize = 15.sp),
                cursorBrush = SolidColor(ShiftAccent),
                modifier = Modifier.fillMaxWidth(),
            )
        }
        Text("Lock and notifications show this. Never a hotel name.", fontSize = 12.sp, color = ShiftMuted)
        Spacer(Modifier.height(16.dp))
        DeskStrip(snap.assistantOn, store::setAssistantOn)
        Text("Assistant sends, then you Take over.", fontSize = 12.sp, color = ShiftMuted)
        Spacer(Modifier.height(16.dp))
        Text("Assistant model key", fontSize = 13.sp, color = ShiftMuted)
        Text(
            if (snap.hasAssistantKey) {
                "Saved on this phone. Not shown again. Desk uses it to screen and book. Take over and Desk off skip it."
            } else {
                "Paste once. Stays on this phone. Desk uses it to screen and book. Rules still run without it. Take over and Desk off skip it."
            },
            fontSize = 12.sp,
            color = ShiftMuted,
        )
        Box(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(ShiftFill)
                .padding(12.dp),
        ) {
            BasicTextField(
                value = key.value,
                onValueChange = { key.value = it },
                textStyle = TextStyle(color = ShiftInk, fontSize = 15.sp),
                cursorBrush = SolidColor(ShiftAccent),
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                modifier = Modifier.fillMaxWidth(),
                decorationBox = { inner ->
                    if (key.value.isEmpty()) Text("Paste key", color = ShiftMuted, fontSize = 15.sp)
                    inner()
                },
            )
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            GhostButton("Save on this phone") {
                store.saveAssistantKey(key.value)
                key.value = ""
            }
            GhostButton("Clear key") { store.clearAssistantKey() }
        }
    }
}

@Composable
private fun StartDoneBar(snap: ShiftSnapshot, store: ShiftStore) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(12.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        FatButton("Starting", modifier = Modifier.weight(1f)) {
            if (snap.holds.isNotEmpty()) store.startSession() else store.openOutcall()
        }
        FatButton("Done", modifier = Modifier.weight(1f), danger = true) {
            if (snap.outcallNeedsPin) store.openPin() else store.endSession(null)
        }
    }
}

@Composable
private fun OutcallSheet(store: ShiftStore) {
    Box(
        Modifier
            .fillMaxSize()
            .background(androidx.compose.ui.graphics.Color(0x66000000))
            .clickable { store.closeOutcall() },
        contentAlignment = Alignment.BottomCenter,
    ) {
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp))
                .background(ShiftBg)
                .clickable(enabled = false) {}
                .padding(20.dp),
        ) {
            Text("Outcall", fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
            Text("Opt-in. PIN on Done. This is travel time, not a map.", fontSize = 13.sp, color = ShiftMuted)
            Spacer(Modifier.height(12.dp))
            FatButton("Start now") { store.startOutcall(0) }
            Spacer(Modifier.height(8.dp))
            FatButton("Buffer 15 min") { store.startOutcall(15) }
            Spacer(Modifier.height(8.dp))
            FatButton("Buffer 30 min") { store.startOutcall(30) }
            Spacer(Modifier.height(8.dp))
            GhostButton("Cancel") { store.closeOutcall() }
        }
    }
}

@Composable
private fun PinSheet(snap: ShiftSnapshot, store: ShiftStore) {
    val pin = remember { mutableStateOf("") }
    Box(
        Modifier
            .fillMaxSize()
            .background(androidx.compose.ui.graphics.Color(0x66000000)),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            Modifier
                .fillMaxWidth()
                .padding(24.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(ShiftBg)
                .padding(20.dp),
        ) {
            Text("PIN to end outcall", fontWeight = FontWeight.SemiBold)
            Text("Demo PIN is 0000 until you set your own.", fontSize = 13.sp, color = ShiftMuted)
            Spacer(Modifier.height(8.dp))
            Box(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .background(ShiftFill)
                    .padding(12.dp),
            ) {
                BasicTextField(
                    value = pin.value,
                    onValueChange = { pin.value = it.take(8) },
                    textStyle = TextStyle(color = ShiftInk, fontSize = 18.sp),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    visualTransformation = PasswordVisualTransformation(),
                    cursorBrush = SolidColor(ShiftAccent),
                )
            }
            if (snap.pinError) Text("Wrong PIN", color = ShiftDanger, fontSize = 13.sp)
            Spacer(Modifier.height(12.dp))
            FatButton("Done") { store.endSession(pin.value) }
            Spacer(Modifier.height(8.dp))
            GhostButton("Cancel") { store.closePin() }
        }
    }
}

@Composable
private fun TabBar(tab: Tab, onChange: (Tab) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .border(width = 1.dp, color = ShiftLine)
            .padding(vertical = 10.dp),
    ) {
        Tab.entries.forEach { item ->
            val title = when (item) {
                Tab.Inbox -> "Inbox"
                Tab.Today -> "Today"
                Tab.People -> "People"
                Tab.Me -> "Me"
            }
            Box(
                Modifier
                    .weight(1f)
                    .clickable { onChange(item) },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    title,
                    fontSize = 13.sp,
                    color = if (tab == item) ShiftInk else ShiftMuted,
                    fontWeight = if (tab == item) FontWeight.Medium else FontWeight.Normal,
                )
            }
        }
    }
}

@Composable
private fun FatButton(
    title: String,
    modifier: Modifier = Modifier,
    danger: Boolean = false,
    onClick: () -> Unit,
) {
    Box(
        modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(if (danger) ShiftDanger else ShiftInk)
            .clickable(onClick = onClick)
            .padding(vertical = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(title, color = androidx.compose.ui.graphics.Color.White, fontWeight = FontWeight.Medium, fontSize = 16.sp)
    }
}

@Composable
private fun GhostButton(title: String, onClick: () -> Unit) {
    Box(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .border(1.dp, ShiftLine, RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(title, color = ShiftInk, fontSize = 15.sp)
    }
}

private fun clock(at: Long): String = SimpleDateFormat("h:mm", Locale.US).format(Date(at))
private fun whenStamp(at: Long): String {
    if (at == 0L) return ""
    val delta = System.currentTimeMillis() - at
    val mins = (delta / 60_000).toInt()
    return when {
        mins < 60 -> "${mins}m"
        mins < 60 * 24 -> "${mins / 60}h"
        else -> "${mins / (60 * 24)}d"
    }
}
