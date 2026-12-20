package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AttendanceRow
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.GradeKinds
import ir.hammadreseh.nativeapp.GradeRow
import ir.hammadreseh.nativeapp.Jalali
import ir.hammadreseh.nativeapp.PointRow
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.statusAttendance
import ir.hammadreseh.nativeapp.disciplineSummary
import ir.hammadreseh.nativeapp.fa
import ir.hammadreseh.nativeapp.gradeTo20
import ir.hammadreseh.nativeapp.overallAverage
import ir.hammadreseh.nativeapp.subjectAverage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private class StatusData(
    val grades: List<GradeRow>,
    val points: List<PointRow>,
    val attendance: List<AttendanceRow>,
)

/** 18.0 → "18", 18.5 → "18.5". */
private fun numText(d: Double): String = if (d % 1.0 == 0.0) d.toLong().toString() else d.toString()

private val statusPeriodNames get() = listOf("", tr("زنگ اول", "1st period"), tr("زنگ دوم", "2nd period"), tr("زنگ سوم", "3rd period"), tr("زنگ چهارم", "4th period"))

/** The student's own status (web `MyStatus` → `StudentDetail` with `selfView`). Ranks are not shown. */
@Composable
fun MyStatusScreen(session: AuthSession, onBack: () -> Unit) {
    var data by remember { mutableStateOf<StatusData?>(null) }
    var error by remember { mutableStateOf(false) }
    var tab by remember { mutableIntStateOf(0) }

    LaunchedEffect(session.userId) {
        val loaded = withContext(Dispatchers.IO) {
            runCatching {
                StatusData(SupabaseApi.loadGrades(session), SupabaseApi.loadPoints(session), SupabaseApi.loadAttendance(session))
            }.getOrNull()
        }
        if (loaded == null) error = true else data = loaded
    }

    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
            Text(tr("وضعیت من", "My status"), style = MaterialTheme.typography.headlineSmall)
        }

        val d = data
        when {
            error -> Column(Modifier.fillMaxWidth().padding(top = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(tr("اطلاعات بارگذاری نشد.", "Data failed to load."), textAlign = TextAlign.Center)
                Spacer(Modifier.height(8.dp))
                OutlinedButton(onClick = { error = false; data = null }) { Text(tr("تلاش دوباره", "Try again")) }
            }
            d == null -> Column(Modifier.fillMaxWidth().padding(top = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                ExpressiveLoader(Modifier.size(48.dp))
            }
            else -> {
                TabRow(selectedTabIndex = tab) {
                    Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text(tr("انضباطی", "Discipline")) })
                    Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text(tr("تحصیلی", "Academic")) })
                }
                if (tab == 0) DisciplinePanel(d) else AcademicPanel(d)
            }
        }
    }
}

@Composable
private fun StatCard(title: String, content: @Composable () -> Unit) {
    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            content()
        }
    }
}

@Composable
private fun LabelValue(label: String, value: String, emphasize: Boolean = false) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(
            value,
            style = MaterialTheme.typography.titleLarge,
            fontWeight = if (emphasize) FontWeight.ExtraBold else FontWeight.SemiBold,
        )
    }
}

@Composable
private fun DisciplinePanel(d: StatusData) {
    val points = disciplineSummary(d.points)
    val att = statusAttendance(d.attendance)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        StatCard(tr("امتیازات", "Points")) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                LabelValue(tr("مثبت", "Positive"), Jalali.digits(points.positive))
                LabelValue(tr("منفی", "Negative"), Jalali.digits(points.negative))
                LabelValue(tr("امتیاز کل", "Total points"), Jalali.digits(points.total), emphasize = true)
            }
        }
        StatCard(tr("تاخیرها", "Lateness")) {
            Text(Jalali.digits(att.late), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        }
        StatCard(tr("غیبت‌ها", "Absences")) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                LabelValue(tr("موجه", "Excused"), Jalali.digits(att.excusedAbsent))
                LabelValue(tr("ناموجه", "Unexcused"), Jalali.digits(att.unexcusedAbsent))
            }
        }
        if (d.attendance.isNotEmpty()) {
            StatCard(tr("ریز تاخیر و غیبت", "Lateness and absence details")) {
                d.attendance.forEach { r ->
                    val period = statusPeriodNames.getOrNull(r.period)?.takeIf { it.isNotBlank() }
                        ?: if (r.period > 0) tr("زنگ ${r.period}", "Period ${r.period}") else null
                    val kind = when {
                        r.kind == "late" -> tr("تاخیر", "Late")
                        r.excused -> tr("غیبت موجه", "Excused absence")
                        else -> tr("غیبت ناموجه", "Unexcused absence")
                    }
                    val line = Jalali.full(r.onDate) + (period?.let { " — $it" } ?: "") + " — " + kind +
                        (r.note?.takeIf { it.isNotBlank() }?.let { " ($it)" } ?: "")
                    Text(line.fa(), style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
        Spacer(Modifier.height(16.dp))
    }
}

@Composable
private fun AcademicPanel(d: StatusData) {
    val overall = overallAverage(d.grades)
    val subjects = d.grades.map { it.subjectId }.distinct()
    LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 16.dp)) {
        item {
            StatCard(tr("معدل کل", "Overall average")) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text(
                        overall?.let { String.format(java.util.Locale.ENGLISH, "%.1f", it).fa() } ?: "—",
                        style = MaterialTheme.typography.displaySmall,
                        fontWeight = FontWeight.ExtraBold,
                    )
                    Text(tr(" از ۲۰", " out of 20"), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
        if (subjects.isEmpty()) {
            item { Text(tr("هنوز نمره‌ای ثبت نشده است.", "No grades recorded yet."), style = MaterialTheme.typography.bodyMedium) }
        }
        items(subjects, key = { it }) { sid ->
            SubjectGradesCard(sid, d.grades.filter { it.subjectId == sid }, subjectAverage(d.grades, sid))
        }
    }
}

@Composable
private fun SubjectGradesCard(subjectId: String, rows: List<GradeRow>, avg: Double?) {
    var open by remember { mutableStateOf(false) }
    val sorted = rows.sortedByDescending { it.givenOn }
    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(14.dp)) {
            Row(
                Modifier.fillMaxWidth().clickable { open = !open },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(Subjects.name(subjectId), style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
                Text(
                    avg?.let { String.format(java.util.Locale.ENGLISH, "%.1f", it).fa() } ?: "—",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                Icon(
                    Icons.Filled.ExpandMore,
                    contentDescription = if (open) tr("بستن", "Close") else tr("نمایش نمره‌ها", "Show grades"),
                    modifier = Modifier.size(24.dp).padding(start = 4.dp),
                )
            }
            if (open) {
                Spacer(Modifier.height(8.dp))
                if (sorted.isEmpty()) {
                    Text(tr("نمره‌ای ثبت نشده است.", "No grades recorded."), style = MaterialTheme.typography.bodySmall)
                }
                sorted.forEach { g ->
                    val kind = GradeKinds.label(g.kind) ?: tr("بدون نوع", "No type")
                    val title = g.title?.takeIf { it.isNotBlank() }?.let { " • $it" } ?: ""
                    val scaled = if (g.max > 0 && g.max != 20.0) tr(" (${String.format(java.util.Locale.ENGLISH, "%.1f", gradeTo20(g)).fa()} از ۲۰)", " (${String.format(java.util.Locale.ENGLISH, "%.1f", gradeTo20(g)).fa()} out of 20)") else ""
                    Column(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                        Text("$kind$title — ${Jalali.full(g.givenOn)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            tr("${numText(g.score)} از ${numText(g.max)}$scaled", "${numText(g.score)} of ${numText(g.max)}$scaled").fa(),
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }
        }
    }
}
