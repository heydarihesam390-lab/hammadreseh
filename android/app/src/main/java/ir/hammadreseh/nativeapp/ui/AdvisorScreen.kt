package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import ir.hammadreseh.nativeapp.fa

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import ir.hammadreseh.nativeapp.AppPrefs
import ir.hammadreseh.nativeapp.AdvisorConsent
import ir.hammadreseh.nativeapp.AdvisorSummary
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.ZoneId

private data class ChatMsg(val id: Long, val fromStudent: Boolean, val text: String, val pending: Boolean = false, val error: Boolean = false)

private val tehran: ZoneId = ZoneId.of("Asia/Tehran")

/** Quick questions, the same as the web's CAPABILITIES list. */
private val quickQuestions get() = listOf(
    tr("پیشنهاد مطالعه برای این هفته", "Study suggestion for this week") to tr("برای این هفته پیشنهاد مطالعه بده. بگو هر درس چند ساعت و در کدام روزها.", "Suggest a study plan for this week. Say how many hours for each subject and on which days."),
    tr("بررسی نمرات من", "Review my grades") to tr("نمرات مرا بررسی کن و بگو روی کدام درس بیشتر کار کنم.", "Review my grades and tell me which subject I should work on more."),
    tr("کارهای دارای امتیاز مثبت", "Actions that earn positive points") to tr("چه کارهایی در مدرسه می‌توانم انجام بدهم تا امتیاز مثبت بگیرم؟", "What can I do at school to earn positive points?"),
)

/** Study week in Tehran time: starts on Saturday, as the web app does. */
private fun studyWeekRange(): Pair<String, String> {
    val today = LocalDate.now(tehran)
    val jsDow = today.dayOfWeek.value % 7 // Sunday = 0 … Saturday = 6
    val start = today.minusDays(((jsDow + 1) % 7).toLong())
    return start.toString() to start.plusDays(6).toString()
}

/**
 * «مشاور هم‌مدرسه», styled like the web's Gemini-like chat: a greeting, suggestion list,
 * plain replies, and a rounded input capsule. The app builds an anonymous summary and sends it with each question
 * to the `student-advisor` Edge Function, which checks the student's permission on the server.
 * Messages stay in memory only, as on the web.
 */
@Composable
fun AdvisorScreen(session: AuthSession, firstName: String, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var consent by remember { mutableStateOf<AdvisorConsent?>(null) }
    var consentError by remember { mutableStateOf<String?>(null) }
    var settingsOpen by remember { mutableStateOf(false) }
    val messages = remember { mutableStateListOf<ChatMsg>() }
    var nextId by remember { mutableStateOf(1L) }
    var draft by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()
    val allowed = consent?.allowed == true

    LaunchedEffect(session.userId) {
        val result = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadAdvisorConsent(session) } }
        result.onSuccess { consent = it }.onFailure { consentError = it.message ?: tr("خطا در دریافت تنظیمات مشاور.", "Failed to load advisor settings.") }
    }

    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) {
            // Reduce motion (profile setting): jump instead of animating the scroll.
            if (AppPrefs.reduceMotion.value) listState.scrollToItem(messages.lastIndex)
            else listState.animateScrollToItem(messages.lastIndex)
        }
    }

    fun setConsent(value: Boolean) {
        consentError = null
        scope.launch {
            val result = withContext(Dispatchers.IO) { runCatching { SupabaseApi.saveAdvisorConsent(session, value) } }
            result.onSuccess { consent = AdvisorConsent(decided = true, allowed = value) }
                .onFailure { consentError = it.message ?: tr("ذخیره انجام نشد.", "Save failed.") }
        }
    }

    fun send(text: String) {
        val question = text.trim()
        if (question.isEmpty() || busy || !allowed) return
        val userId = nextId
        val waitId = nextId + 1
        nextId += 2
        messages += ChatMsg(userId, fromStudent = true, text = question)
        messages += ChatMsg(waitId, fromStudent = false, text = "", pending = true)
        draft = ""
        busy = true

        fun replace(msg: ChatMsg) {
            val i = messages.indexOfFirst { it.id == waitId }
            if (i >= 0) messages[i] = msg
        }

        scope.launch {
            val result = withContext(Dispatchers.IO) {
                runCatching {
                    val (start, end) = studyWeekRange()
                    val hours = SupabaseApi.loadStudyHours(session, start, end)
                    val grades = SupabaseApi.loadGrades(session)
                    val points = SupabaseApi.loadPoints(session)
                    val summary = AdvisorSummary.build(hours, grades, points)
                    SupabaseApi.askAdvisor(session, summary, question)
                }
            }
            result.onSuccess { replace(ChatMsg(waitId, fromStudent = false, text = it)) }
                .onFailure { replace(ChatMsg(waitId, fromStudent = false, text = it.message ?: tr("اتصال به مشاور برقرار نشد.", "Could not connect to the advisor."), error = true)) }
            busy = false
        }
    }

    Column(Modifier.fillMaxSize().padding(horizontal = 12.dp, vertical = 8.dp)) {
        // Top bar: back, title, settings (consent and clearing the chat).
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
            Text(tr("مشاور هم‌مدرسه", "HamMadreseh advisor"), style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
            IconButton(onClick = { settingsOpen = true }) { Icon(Icons.Filled.Settings, contentDescription = tr("تنظیمات مشاور", "Advisor settings")) }
        }

        consentError?.let { Text(it, color = scheme.error, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(horizontal = 12.dp)) }

        LazyColumn(
            state = listState,
            modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 8.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                if (messages.isEmpty()) {
                    // Greeting hero (`.gm-hero`).
                    Column(Modifier.fillMaxWidth().padding(top = 48.dp, bottom = 24.dp)) {
                        Text(
                            tr("سلام، ${firstName.ifBlank { tr("دانش‌آموز", "Student") }}", "Hello, ${firstName.ifBlank { tr("دانش‌آموز", "Student") }}"),
                            style = MaterialTheme.typography.displaySmall.copy(fontSize = 32.sp, lineHeight = 40.sp, fontWeight = androidx.compose.ui.text.font.FontWeight.Normal),
                            color = scheme.onSurfaceVariant,
                        )
                        Text(
                            tr("چه کمکی از من بر می‌آید؟", "How can I help?"),
                            style = MaterialTheme.typography.bodyLarge,
                            color = scheme.onSurfaceVariant,
                        )
                    }
                }
            }
            item {
                val c = consent
                if (c != null && !c.decided) {
                    Card(colors = CardDefaults.cardColors(containerColor = scheme.tertiaryContainer), modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                tr("آیا اجازه می‌دهید مشاور، خلاصهٔ ناشناس مطالعه، نمرات و امتیازهای شما را ببیند؟ نام و کد دانش‌آموزی فرستاده نمی‌شود.", "Do you allow the advisor to see an anonymous summary of your study, grades and points? Your name and student code are not sent."),
                                style = MaterialTheme.typography.bodyMedium,
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick = { setConsent(true) }) { Text(tr("اجازه می‌دهم", "Allow")) }
                                OutlinedButton(onClick = { setConsent(false) }) { Text(tr("اجازه نمی‌دهم", "Don't allow")) }
                            }
                        }
                    }
                } else if (c == null && consentError == null) {
                    ExpressiveLoader(Modifier.size(40.dp))
                }
            }
            items(messages, key = { it.id }) { m ->
                when {
                    m.pending -> Row(Modifier.padding(start = 4.dp)) { ExpressiveLoader(Modifier.size(24.dp)) }
                    m.fromStudent -> Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Start) {
                        Box(
                            Modifier
                                .clip(RoundedCornerShape(24.dp))
                                .background(scheme.surfaceContainerHigh)
                                .padding(horizontal = 16.dp, vertical = 10.dp),
                        ) {
                            Text(m.text.fa(), style = MaterialTheme.typography.bodyLarge, color = scheme.onSurface)
                        }
                    }
                    else -> Text(
                        m.text.fa(),
                        style = MaterialTheme.typography.bodyLarge,
                        color = if (m.error) scheme.error else scheme.onSurface,
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                    )
                }
            }
        }

        // Suggestions (`.gm-caps`), shown until the first question.
        if (allowed && messages.isEmpty()) {
            Column(Modifier.fillMaxWidth().padding(bottom = 8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                val icons = listOf(Icons.Filled.MenuBook, Icons.Filled.School, Icons.Filled.Star)
                quickQuestions.forEachIndexed { i, (label, prompt) ->
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(24.dp))
                            .clickable(enabled = !busy) { send(prompt) }
                            .padding(horizontal = 12.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                    ) {
                        Icon(icons[i], contentDescription = null, tint = scheme.onSurfaceVariant, modifier = Modifier.size(22.dp))
                        Text(label, style = MaterialTheme.typography.bodyLarge, color = scheme.onSurface)
                    }
                }
            }
        }

        // Input capsule (`.advisor-capsule`): attach (disabled), text, voice (disabled), send.
        Row(
            Modifier
                .fillMaxWidth()
                .padding(bottom = 8.dp)
                .clip(RoundedCornerShape(30.dp))
                .background(scheme.surfaceContainerLowest)
                .border(1.dp, scheme.outlineVariant, RoundedCornerShape(30.dp))
                .padding(start = 6.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(44.dp).clip(CircleShape), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.Add, contentDescription = tr("پیوست (به‌زودی)", "Attachment (coming soon)"), tint = scheme.onSurfaceVariant.copy(alpha = 0.5f))
            }
            BasicTextField(
                value = draft,
                onValueChange = { draft = it },
                enabled = allowed && !busy,
                singleLine = false,
                maxLines = 4,
                textStyle = MaterialTheme.typography.bodyLarge.copy(color = scheme.onSurface, textAlign = TextAlign.Start),
                cursorBrush = SolidColor(scheme.primary),
                modifier = Modifier.weight(1f).padding(horizontal = 6.dp),
                decorationBox = { inner ->
                    Box(contentAlignment = Alignment.CenterStart) {
                        if (draft.isEmpty()) {
                            Text(
                                if (allowed) tr("از مشاور بپرسید", "Ask the advisor") else tr("برای گفتگو، اجازه را تنظیم کنید", "Set permission to start a chat"),
                                style = MaterialTheme.typography.bodyLarge,
                                color = scheme.onSurfaceVariant,
                            )
                        }
                        inner()
                    }
                },
            )
            Box(Modifier.size(44.dp).clip(CircleShape), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.Mic, contentDescription = tr("ورودی صوتی (به‌زودی)", "Voice input (coming soon)"), tint = scheme.onSurfaceVariant.copy(alpha = 0.5f))
            }
            val canSend = allowed && draft.isNotBlank() && !busy
            Box(
                Modifier
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(if (canSend) scheme.primary else scheme.surfaceContainerHighest)
                    .clickable(enabled = canSend) { send(draft) },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    Icons.AutoMirrored.Filled.Send,
                    contentDescription = tr("ارسال", "Send"),
                    tint = if (canSend) scheme.onPrimary else scheme.onSurfaceVariant,
                    modifier = Modifier.size(20.dp),
                )
            }
        }
    }

    if (settingsOpen) {
        AlertDialog(
            onDismissRequest = { settingsOpen = false },
            title = { Text(tr("تنظیمات مشاور", "Advisor settings")) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(tr("دسترسی مشاور به داده‌ها", "Advisor access to data"), style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                        Switch(checked = allowed, enabled = consent != null, onCheckedChange = { setConsent(it) })
                    }
                    Text(
                        tr("نام و کد دانش‌آموزی فرستاده نمی‌شود.", "Your name and student code are not sent."),
                        style = MaterialTheme.typography.bodySmall,
                        color = scheme.onSurfaceVariant,
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    messages.clear()
                    settingsOpen = false
                }) { Text(tr("پاک کردن گفتگو", "Clear chat")) }
            },
            dismissButton = { TextButton(onClick = { settingsOpen = false }) { Text(tr("بستن", "Close")) } },
        )
    }
}

