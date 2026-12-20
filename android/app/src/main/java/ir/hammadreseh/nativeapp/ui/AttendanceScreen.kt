package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.layout.size
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.IntrinsicSize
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
import ir.hammadreseh.nativeapp.AttendanceRow
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale
import ir.hammadreseh.nativeapp.fa
import ir.hammadreseh.nativeapp.Jalali


/** Late and absent events for the student. Present days are not stored, so only these events are listed. */
@Composable
fun AttendanceScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    var rows by remember { mutableStateOf<List<AttendanceRow>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun reload() {
        error = null
        rows = null
        scope.launch {
            val result = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadAttendance(session) } }
            result.onSuccess { rows = it }.onFailure { error = it.message ?: tr("خطا در دریافت اطلاعات.", "Failed to load data.") }
        }
    }

    LaunchedEffect(session.userId) { reload() }

    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
            Text(tr("حضور و غیاب", "Attendance"), style = MaterialTheme.typography.headlineSmall)
        }

        val current = rows
        when {
            error != null -> Column(Modifier.fillMaxWidth().padding(top = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(error!!, textAlign = TextAlign.Center)
                OutlinedButton(onClick = { reload() }) { Text(tr("تلاش دوباره", "Try again")) }
            }
            current == null -> Column(Modifier.fillMaxWidth().padding(top = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                ExpressiveLoader(Modifier.size(48.dp))
            }
            else -> {
                val late = current.count { it.kind == "late" }
                val excused = current.count { it.kind == "absent" && it.excused }
                val unexcused = current.count { it.kind == "absent" && !it.excused }
                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SummaryCard(tr("تأخیر", "Late"), late, Modifier.weight(1f))
                    SummaryCard(tr("غیبت موجه", "Excused absence"), excused, Modifier.weight(1f))
                    SummaryCard(tr("غیبت غیرموجه", "Unexcused absence"), unexcused, Modifier.weight(1f))
                }
                if (current.isEmpty()) {
                    Text(
                        tr("تأخیر یا غیبتی ثبت نشده است.", "No lateness or absence recorded."),
                        modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
                        textAlign = TextAlign.Center,
                    )
                } else {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(current, key = { it.id }) { row -> AttendanceEventCard(row) }
                    }
                }
            }
        }
    }
}

@Composable
private fun SummaryCard(label: String, count: Int, modifier: Modifier) {
    Card(modifier = modifier.fillMaxHeight(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
        Column(Modifier.fillMaxHeight().padding(12.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            Text(count.toString().fa(), style = MaterialTheme.typography.titleLarge)
            Text(label, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
        }
    }
}

@Composable
private fun AttendanceEventCard(row: AttendanceRow) {
    val label = when {
        row.kind == "late" -> tr("تأخیر", "Late")
        row.excused -> tr("غیبت موجه", "Excused absence")
        else -> tr("غیبت غیرموجه", "Unexcused absence")
    }
    Card(modifier = Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(Modifier.fillMaxWidth()) {
                Text(label, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                Text(
                    Jalali.full(row.onDate),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            val periodText = if (row.period > 0) tr("زنگ ${row.period}", "Period ${row.period}") else tr("کل روز", "Full day")
            Text(periodText, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (!row.note.isNullOrBlank()) {
                Text(row.note, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}
