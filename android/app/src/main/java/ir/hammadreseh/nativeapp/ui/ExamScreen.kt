package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.layout.size
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.ExamSchedule
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale
import ir.hammadreseh.nativeapp.fa
import ir.hammadreseh.nativeapp.Jalali


/** Titles of exam kinds, the same as `EXAM_KIND_LABEL` in the web app. */
private val examKindLabels get() = mapOf(
    "monthly" to tr("امتحان ماهانه", "Monthly exam"),
    "term1" to tr("امتحان ترم اول", "First-term exam"),
    "term2" to tr("امتحان ترم دوم", "Second-term exam"),
    "quiz" to tr("امتحان تستی", "Multiple-choice test"),
    "other" to tr("سایر", "Other"),
)

private fun examTitle(s: ExamSchedule): String =
    if (s.kind == "other") s.kindLabel.ifBlank { examKindLabels["other"]!! } else examKindLabels[s.kind] ?: s.kindLabel

/** Exam schedules for the student's class (and for every class). */
@Composable
fun ExamScheduleScreen(session: AuthSession, classCode: String, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<ExamSchedule>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun reload() {
        error = null
        list = null
        scope.launch {
            val result = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadExamSchedules(session, classCode) } }
            result.onSuccess { list = it }.onFailure { error = it.message ?: tr("خطا در دریافت برنامهٔ امتحانی.", "Failed to load the exam schedule.") }
        }
    }

    LaunchedEffect(session.userId, classCode) { reload() }

    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
            Text(tr("برنامهٔ امتحانی", "Exam schedule"), style = MaterialTheme.typography.headlineSmall)
        }

        val current = list
        when {
            error != null -> Column(Modifier.fillMaxWidth().padding(top = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(error!!, textAlign = TextAlign.Center)
                OutlinedButton(onClick = { reload() }) { Text(tr("تلاش دوباره", "Try again")) }
            }
            current == null -> Column(Modifier.fillMaxWidth().padding(top = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                ExpressiveLoader(Modifier.size(48.dp))
            }
            current.isEmpty() -> Text(
                tr("برنامهٔ امتحانی‌ای ثبت نشده است.", "No exam schedule has been added."),
                modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
                textAlign = TextAlign.Center,
            )
            else -> LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(current, key = { it.id }) { s -> ExamCard(s) }
            }
        }
    }
}

@Composable
private fun ExamCard(s: ExamSchedule) {
    Card(modifier = Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(examTitle(s), style = MaterialTheme.typography.titleMedium)
            Text(
                if (s.classes.isEmpty()) tr("برای همهٔ کلاس‌ها", "For all classes") else tr("کلاس: ${s.classes.joinToString(tr("، ", ", "))}", "Classes: ${s.classes.joinToString(tr("، ", ", "))}"),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            if (s.items.isEmpty()) {
                Text(tr("جدول امتحان هنوز کامل نیست.", "The exam table is not complete yet."), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            s.items.forEach { item ->
                Column(Modifier.fillMaxWidth().padding(top = 4.dp)) {
                    Text(
                        "${Jalali.full(item.date)} • ${item.book}",
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    val lessons = if (item.lessonFrom == item.lessonTo) tr("درس ${item.lessonFrom}", "Lesson ${item.lessonFrom}") else tr("درس ${item.lessonFrom} تا ${item.lessonTo}", "Lesson ${item.lessonFrom} to ${item.lessonTo}")
                    Text(lessons, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            if (s.notes.isNotBlank()) {
                Text(s.notes, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.tertiary)
            }
        }
    }
}
