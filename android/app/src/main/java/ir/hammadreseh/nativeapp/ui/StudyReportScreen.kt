package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.layout.size
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.StudyDay
import ir.hammadreseh.nativeapp.StudyRules
import ir.hammadreseh.nativeapp.StudyWeek
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.ZonedDateTime
import java.util.Locale
import ir.hammadreseh.nativeapp.fa
import ir.hammadreseh.nativeapp.Jalali


/** One subject line of the report form. `subject` is a subject id; `hours` is null until chosen. */
private class FormRow(val key: Int) {
    var subject by mutableStateOf<String?>(null)
    var hours by mutableStateOf<Double?>(null)
}

/**
 * Daily study report. The student reports the open day (until 08:00 of the next day), with one or more
 * subjects and hours, or "no study today". The week list shows which days were sent.
 */
@Composable
fun StudyReportScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val now = remember { ZonedDateTime.now(StudyRules.tehran) }
    val today: LocalDate = remember { StudyRules.reportDay(now) }
    val weekStart: LocalDate = remember { StudyRules.weekStart(today) }
    val subjects = remember { Subjects.reportable() }

    var week by remember { mutableStateOf<StudyWeek?>(null) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var version by remember { mutableStateOf(0) }
    val rows = remember { mutableStateListOf(FormRow(1)) }
    var nextKey by remember { mutableStateOf(2) }
    var noStudy by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var prefilled by remember { mutableStateOf(false) }

    LaunchedEffect(session.userId, version) {
        val result = withContext(Dispatchers.IO) {
            runCatching {
                SupabaseApi.loadStudyWeek(session, weekStart.toString(), weekStart.plusDays(6).toString())
            }
        }
        result.onSuccess { week = it }.onFailure { loadError = it.message ?: tr("خطا در دریافت گزارش‌ها.", "Failed to load reports.") }
    }

    // Pre-fill the form from today's stored report, once it has loaded.
    LaunchedEffect(week) {
        val w = week ?: return@LaunchedEffect
        if (prefilled) return@LaunchedEffect
        prefilled = true
        val stored = w[today.toString()]
        if (stored != null && stored.submitted) {
            val entries = stored.hours.filter { it.value > 0 }
            if (entries.isEmpty()) {
                noStudy = true
            } else {
                rows.clear()
                entries.forEach { (id, h) -> rows.add(FormRow(nextKey++).also { it.subject = id; it.hours = h }) }
            }
        }
    }

    fun submit() {
        if (busy) return
        var payload: Map<String, Double> = emptyMap()
        if (!noStudy) {
            val filled = rows.filter { it.subject != null || it.hours != null }
            if (filled.isEmpty()) {
                message = tr("یک درس انتخاب کنید، یا گزینهٔ «امروز مطالعه‌ای نداشتم» را بزنید.", "Choose a subject, or tap “I did not study today”.")
                return
            }
            if (filled.any { it.subject == null || it.hours == null }) {
                message = tr("برای هر درس، هم درس و هم ساعت را انتخاب کنید.", "For each subject, choose both the subject and the time.")
                return
            }
            val ids = filled.map { it.subject!! }
            if (ids.toSet().size != ids.size) {
                message = tr("هر درس فقط یک بار می‌تواند در گزارش باشد.", "Each subject can appear only once in the report.")
                return
            }
            payload = filled.associate { it.subject!! to it.hours!! }
        }
        busy = true
        message = null
        scope.launch {
            val result = withContext(Dispatchers.IO) {
                runCatching { SupabaseApi.submitStudyDay(session, today.toString(), payload) }
            }
            busy = false
            result.onSuccess {
                message = tr("گزارش امروز ثبت شد.", "Today's report saved.")
                version++
            }.onFailure { message = it.message ?: tr("ثبت گزارش انجام نشد.", "Report submission failed.") }
        }
    }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
            Text(tr("گزارش مطالعه", "Study report"), style = MaterialTheme.typography.headlineSmall)
        }

        Text(
            tr("گزارش امروز (${Jalali.longDate(today)}) تا ساعت ${StudyRules.CUTOFF_HOUR} صبح روز بعد باز است.", "Today's report (${Jalali.longDate(today)}) open until ${StudyRules.CUTOFF_HOUR} AM the next day.").fa(),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        // Week overview
        Card(modifier = Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(tr("این هفته", "This week"), style = MaterialTheme.typography.titleSmall)
                val w = week
                when {
                    loadError != null -> Text(loadError!!, style = MaterialTheme.typography.bodySmall)
                    w == null -> ExpressiveLoader(Modifier.size(48.dp))
                    else -> (0 until StudyRules.WEEK_LENGTH).forEach { i ->
                        val day = weekStart.plusDays(i.toLong())
                        val entry: StudyDay? = w[day.toString()]
                        val status = when {
                            day.isAfter(today) -> tr("هنوز نرسیده", "Not yet")
                            entry?.submitted == true -> tr("ارسال شد", "Sent")
                            day == today -> tr("باز است", "Open")
                            else -> tr("ارسال نشد", "Not sent")
                        }
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            Text(StudyRules.weekdayName(i), style = MaterialTheme.typography.bodyMedium, modifier = Modifier.width(96.dp))
                            Text(status, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.weight(1f))
                            if (entry?.submitted == true) {
                                Text(tr("${formatHours(entry.total)} ساعت", "${formatHours(entry.total)} hours").fa(), style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }
            }
        }

        // Today's form
        Text(tr("گزارش امروز", "Today's report"), style = MaterialTheme.typography.titleMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = noStudy,
                onClick = {
                    noStudy = !noStudy
                    if (noStudy) {
                        rows.clear()
                        rows.add(FormRow(nextKey++))
                    }
                },
                label = { Text(tr("امروز مطالعه‌ای نداشتم", "I did not study today")) },
            )
        }

        if (!noStudy) {
            rows.forEach { row ->
                Card(modifier = Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
                    Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        PickerButton(
                            label = row.subject?.let { Subjects.name(it) } ?: tr("درس", "Subject"),
                            options = subjects.map { it.second },
                            modifier = Modifier.weight(1f),
                            onPick = { idx -> row.subject = subjects[idx].first },
                        )
                        PickerButton(
                            label = row.hours?.let { StudyRules.hourLabel(it) } ?: tr("ساعت", "Time"),
                            options = StudyRules.hourOptions.map { StudyRules.hourLabel(it) },
                            modifier = Modifier.weight(1f),
                            onPick = { idx -> row.hours = StudyRules.hourOptions[idx] },
                        )
                        IconButton(onClick = {
                            if (rows.size > 1) rows.remove(row) else { row.subject = null; row.hours = null }
                        }) { Icon(Icons.Filled.Close, contentDescription = tr("حذف این درس", "Remove this subject")) }
                    }
                }
            }
            OutlinedButton(onClick = { rows.add(FormRow(nextKey++)) }) { Text(tr("افزودن درس", "Add subject")) }
        }

        message?.let {
            Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary, textAlign = TextAlign.Start)
        }

        Button(onClick = { submit() }, enabled = !busy, modifier = Modifier.fillMaxWidth()) {
            Text(if (busy) tr("در حال ثبت…", "Submitting…") else tr("ثبت گزارش", "Submit report"))
        }
    }
}

/** A button that opens a menu of options and reports the chosen index. */
@Composable
private fun PickerButton(label: String, options: List<String>, modifier: Modifier, onPick: (Int) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box(modifier) {
        OutlinedButton(onClick = { open = true }, modifier = Modifier.fillMaxWidth()) {
            Text(label, maxLines = 1)
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            options.forEachIndexed { i, text ->
                DropdownMenuItem(
                    text = { Text(text) },
                    onClick = {
                        open = false
                        onPick(i)
                    },
                )
            }
        }
    }
}

private fun formatHours(h: Double): String =
    if (h % 1.0 == 0.0) h.toInt().toString().fa() else String.format(Locale.ENGLISH, "%.1f", h).fa()
