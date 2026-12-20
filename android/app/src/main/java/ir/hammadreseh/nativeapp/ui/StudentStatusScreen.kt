package ir.hammadreseh.nativeapp.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AccountInfo
import ir.hammadreseh.nativeapp.AttendanceRow
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.GradeKinds
import ir.hammadreseh.nativeapp.GradeRow
import ir.hammadreseh.nativeapp.Jalali
import ir.hammadreseh.nativeapp.PointRow
import ir.hammadreseh.nativeapp.PrintReports
import ir.hammadreseh.nativeapp.Role
import ir.hammadreseh.nativeapp.StaffAttendanceRow
import ir.hammadreseh.nativeapp.StaffGrade
import ir.hammadreseh.nativeapp.StaffStudent
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.disciplineSummary
import ir.hammadreseh.nativeapp.fa
import ir.hammadreseh.nativeapp.gradeTo20
import ir.hammadreseh.nativeapp.overallAverage
import ir.hammadreseh.nativeapp.statusAttendance
import ir.hammadreseh.nativeapp.subjectAverage
import ir.hammadreseh.nativeapp.subjectRankOf
import ir.hammadreseh.nativeapp.tr
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale

/**
 * Student status for the admin and the upbringing deputy (web `StudentStatus`).
 * Class → student list → two tabs: discipline (points, lateness, absences) and academic (average, subjects, ranks).
 * Staff only; the database policies limit the rows as well.
 */
@Composable
fun StudentStatusScreen(session: AuthSession, account: AccountInfo, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scheme = MaterialTheme.colorScheme
    val full = account.role == Role.ADMIN || (account.role == Role.DEPUTY && account.deputyKind == "education")
    val upbringing = account.role == Role.DEPUTY && account.deputyKind == "upbringing"
    val allowed = full || upbringing

    var students by remember { mutableStateOf<List<StaffStudent>?>(null) }
    var allGrades by remember { mutableStateOf<List<StaffGrade>?>(null) }
    var allAttendance by remember { mutableStateOf<List<StaffAttendanceRow>?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var code by remember { mutableStateOf<String?>(null) }
    var query by remember { mutableStateOf("") }
    var selected by remember { mutableStateOf<StaffStudent?>(null) }

    LaunchedEffect(allowed) {
        if (!allowed) return@LaunchedEffect
        val r = withContext(Dispatchers.IO) {
            runCatching {
                Triple(SupabaseApi.loadStaffStudents(session), SupabaseApi.loadAllGrades(session), SupabaseApi.loadAllAttendance(session))
            }
        }
        r.onSuccess { (s, g, a) -> students = s; allGrades = g; allAttendance = a; loadError = false }
            .onFailure { loadError = true }
    }

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(padding)
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            val chosen = code
            val picked = selected
            val list = students
            StaffHeader(title = picked?.fullName ?: tr("وضعیت دانش‌آموزان", "Student status"), subtitle = "", onBack = {
                    when {
                        picked != null -> selected = null
                        chosen != null -> { code = null; query = "" }
                        else -> onBack()
                    }
                })

            when {
                !allowed -> Text(tr("این بخش فقط برای مدیر و معاون آموزشی و پرورشی است.", "This section is only for the principal and deputies."), color = scheme.onSurfaceVariant)
                loadError -> Text(tr("فهرست دانش‌آموزان بارگذاری نشد.", "Student list failed to load."), color = scheme.error)
                list == null || allGrades == null || allAttendance == null -> Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
                picked != null -> StudentStatusDetail(
                    session = session,
                    student = picked,
                    grades = allGrades!!,
                    attendance = allAttendance!!,
                    showAcademic = true,
                )
                chosen == null -> ClassPicker(list) { code = it }
                else -> {
                    val inClass = list.filter { (it.className ?: NO_CLASS) == chosen }
                        .filter { query.isBlank() || it.fullName.contains(query.trim()) }
                    Text(
                        if (chosen == NO_CLASS) tr("بدون کلاس", "No class") else classLabel(chosen),
                        style = MaterialTheme.typography.titleMedium,
                    )
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it },
                        label = { Text(tr("جستجوی نام", "Search by name")) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    if (inClass.isEmpty()) Text(tr("دانش‌آموزی پیدا نشد.", "No student found."), color = scheme.onSurfaceVariant)
                    inClass.forEach { st ->
                        Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
                            TextButton(onClick = { selected = st }, modifier = Modifier.fillMaxWidth()) { Text(st.fullName) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentStatusDetail(
    session: AuthSession,
    student: StaffStudent,
    grades: List<StaffGrade>,
    attendance: List<StaffAttendanceRow>,
    showAcademic: Boolean,
) {
    val scheme = MaterialTheme.colorScheme
    var tab by remember { mutableStateOf(0) }
    var points by remember { mutableStateOf<List<PointRow>?>(null) }
    var ownGrades by remember { mutableStateOf<List<GradeRow>?>(null) }
    var error by remember { mutableStateOf(false) }

    LaunchedEffect(student.id) {
        val r = withContext(Dispatchers.IO) {
            runCatching { SupabaseApi.loadPointsOf(session, student.id) to SupabaseApi.loadGradesOf(session, student.id) }
        }
        r.onSuccess { (p, g) -> points = p; ownGrades = g }.onFailure { error = true }
    }

    val pts = points
    val own = ownGrades
    if (error) {
        Text(tr("اطلاعات بارگذاری نشد.", "Data failed to load."), color = scheme.error)
        return
    }
    if (pts == null || own == null) {
        Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
        return
    }

    val rows = attendance.filter { it.studentId == student.id }
        .map { AttendanceRow(it.id, it.onDate, it.period, it.kind, it.excused, null) }
    val discipline = disciplineSummary(pts)
    val att = statusAttendance(rows)

    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        TabChip(tr("انضباطی", "Discipline"), selected = tab == 0) { tab = 0 }
        if (showAcademic) TabChip(tr("تحصیلی", "Academic"), selected = tab == 1) { tab = 1 }
    }

    val ctx = androidx.compose.ui.platform.LocalContext.current
    TextButton(onClick = {
        PrintReports.printHtml(
            ctx,
            tr("گزارش وضعیت دانش‌آموز", "Student status report"),
            PrintReports.studentHtml(
                name = student.fullName,
                className = student.className,
                overall = overallAverage(own),
                grades = own,
                points = pts,
                attendance = rows,
                rankOf = { sid -> subjectRankOf(grades, sid, student.id) },
            ),
        )
    }) { Text(tr("گزارش چاپی", "Printable report")) }

    if (tab == 0 || !showAcademic) {
        StatusCard(tr("امتیازات", "Points")) {
            Text(tr("مثبت: ${discipline.positive.toString().fa()}", "Positive: ${discipline.positive.toString().fa()}"))
            Text(tr("منفی: ${discipline.negative.toString().fa()}", "Negative: ${discipline.negative.toString().fa()}"))
            Text(
                tr("امتیاز کل: ${discipline.total.toString().fa()}", "Total points: ${discipline.total.toString().fa()}"),
                style = MaterialTheme.typography.titleMedium,
            )
        }
        StatusCard(tr("تاخیرها", "Lateness")) {
            Text(att.late.toString().fa(), style = MaterialTheme.typography.headlineMedium)
        }
        StatusCard(tr("غیبت‌ها", "Absences")) {
            Text(tr("موجه: ${att.excusedAbsent.toString().fa()}", "Excused: ${att.excusedAbsent.toString().fa()}"))
            Text(tr("ناموجه: ${att.unexcusedAbsent.toString().fa()}", "Unexcused: ${att.unexcusedAbsent.toString().fa()}"))
        }
        if (rows.isNotEmpty()) {
            StatusCard(tr("ریز تاخیر و غیبت", "Lateness and absence details")) {
                rows.forEach { r ->
                    val kindLabel = when {
                        r.kind == "late" -> tr("تاخیر", "Late")
                        r.excused -> tr("غیبت موجه", "Excused absence")
                        else -> tr("غیبت ناموجه", "Unexcused absence")
                    }
                    val where = if (r.period == 0) tr("کل روز", "Full day") else tr("زنگ ${r.period}", "Period ${r.period}")
                    Text("${Jalali.full(r.onDate)} — $where — $kindLabel", style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
    } else {
        val overall = overallAverage(own)
        StatusCard(tr("معدل کل", "Overall average")) {
            Text(
                if (overall == null) "—" else tr("${fmt(overall)} از ۲۰", "${fmt(overall)} out of 20"),
                style = MaterialTheme.typography.headlineMedium,
            )
        }
        if (own.isEmpty()) Text(tr("هنوز نمره‌ای ثبت نشده است.", "No grades recorded yet."), color = scheme.onSurfaceVariant)
        own.map { it.subjectId }.distinct().forEach { sid ->
            SubjectGradesCard(
                subjectId = sid,
                grades = own.filter { it.subjectId == sid },
                avg = subjectAverage(own, sid),
                rank = subjectRankOf(grades, sid, student.id),
            )
        }
    }
}

@Composable
private fun TabChip(label: String, selected: Boolean, onClick: () -> Unit) {
    TextButton(onClick = onClick) {
        Text(label, color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.titleSmall)
    }
}

@Composable
private fun StatusCard(title: String, content: @Composable () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            content()
        }
    }
}

/** One subject on the academic tab: the average and rank, and a toggle that lists every grade of the subject. */
@Composable
private fun SubjectGradesCard(
    subjectId: String,
    grades: List<GradeRow>,
    avg: Double?,
    rank: ir.hammadreseh.nativeapp.SubjectRank?,
) {
    val scheme = MaterialTheme.colorScheme
    var open by remember { mutableStateOf(false) }
    val sorted = grades.sortedByDescending { it.givenOn }
    Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                TextButton(onClick = { open = !open }) {
                    Column(horizontalAlignment = Alignment.Start) {
                        Text(Subjects.name(subjectId), style = MaterialTheme.typography.titleMedium)
                        Text(
                            if (rank != null) tr("رتبه ${rank.rank.toString().fa()} از ${rank.of.toString().fa()}", "Rank ${rank.rank} of ${rank.of}".fa())
                            else tr("رتبه‌بندی ممکن نیست", "Ranking not available"),
                            style = MaterialTheme.typography.bodySmall,
                            color = scheme.onSurfaceVariant,
                        )
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(if (avg == null) "—" else fmt(avg), style = MaterialTheme.typography.titleLarge, color = scheme.primary)
                    Icon(Icons.Filled.KeyboardArrowDown, contentDescription = null, modifier = Modifier.size(20.dp))
                }
            }
            if (open) {
                if (sorted.isEmpty()) Text(tr("نمره‌ای ثبت نشده است.", "No grades recorded."), color = scheme.onSurfaceVariant)
                sorted.forEach { g ->
                    val kind = GradeKinds.label(g.kind) ?: tr("بدون نوع", "No type")
                    val title = if (g.title.isNullOrBlank()) "" else " • ${g.title}"
                    Column {
                        Text("$kind$title — ${Jalali.full(g.givenOn)}", style = MaterialTheme.typography.bodyMedium)
                        val scaled = if (g.max > 0 && g.max != 20.0) tr(" (${fmt(gradeTo20(g))} از ۲۰)", " (${fmt(gradeTo20(g))} out of 20)") else ""
                        Text("${numText(g.score)} ${tr("از", "of")} ${numText(g.max)}$scaled", style = MaterialTheme.typography.bodySmall, color = scheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
}

/** Class-wide message (web `ClassMessageDialog`). Stored as one row without a user; the policy decides who may send it. */
@Composable
fun ClassMessageScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scheme = MaterialTheme.colorScheme
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    var text by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val max = 2000

    Scaffold(snackbarHost = { SnackbarHost(snackbar) }) { padding ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(padding)
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            StaffHeader(title = tr("پیام به کلاس‌ها", "Message to classes"), subtitle = "", onBack = onBack)
            Text(tr("این پیام برای همهٔ کلاس‌ها ارسال می‌شود.", "This message is sent to all classes."), style = MaterialTheme.typography.bodyMedium, color = scheme.onSurfaceVariant)
            OutlinedTextField(
                value = text,
                onValueChange = { if (it.length <= max) text = it },
                label = { Text(tr("متن پیام", "Message text")) },
                supportingText = { Text("${text.length.toString().fa()} / ${max.toString().fa()}") },
                minLines = 4,
                modifier = Modifier.fillMaxWidth(),
            )
            Button(
                enabled = !busy,
                onClick = {
                    val body = text.trim()
                    if (body.isEmpty()) {
                        scope.launch { snackbar.showSnackbar(tr("متن پیام را بنویسید.", "Write the message text.")) }
                        return@Button
                    }
                    busy = true
                    scope.launch {
                        val result = withContext(Dispatchers.IO) { runCatching { SupabaseApi.sendClassMessage(session, body) } }
                        busy = false
                        if (result.isSuccess) {
                            text = ""
                            snackbar.showSnackbar(tr("پیام ارسال شد.", "Message sent."))
                        } else {
                            snackbar.showSnackbar(tr("ارسال انجام نشد.", "Sending failed."))
                        }
                    }
                },
            ) { Text(if (busy) tr("در حال ارسال…", "Sending…") else tr("ارسال", "Send")) }
        }
    }
}

private fun fmt(d: Double): String = String.format(Locale.ENGLISH, "%.1f", d).fa()

private fun numText(d: Double): String {
    val s = if (d % 1.0 == 0.0) d.toLong().toString() else String.format(Locale.ENGLISH, "%.2f", d).trimEnd('0').trimEnd('.')
    return s.fa()
}
