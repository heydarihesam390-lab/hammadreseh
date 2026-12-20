package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.foundation.layout.Box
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
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.Jalali
import ir.hammadreseh.nativeapp.Role
import ir.hammadreseh.nativeapp.StaffStudent
import ir.hammadreseh.nativeapp.StudyDay
import ir.hammadreseh.nativeapp.StudyRules
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.fa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate

/**
 * Staff study report (web `StudyMonitor.tsx`): class → student → weekday of the Saturday–Friday week → that day's report.
 * Admin and education deputy; the upbringing deputy is also allowed on web.
 */
@Composable
fun StudyMonitorScreen(session: AuthSession, account: AccountInfo, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    val allowed = account.role == Role.ADMIN || (account.role == Role.DEPUTY && (account.deputyKind == "education" || account.deputyKind == "upbringing"))
    val today = StudyRules.reportDay()
    val thisWeek = StudyRules.weekStart(today)

    var students by remember { mutableStateOf<List<StaffStudent>?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var code by remember { mutableStateOf<String?>(null) }
    var studentId by remember { mutableStateOf<String?>(null) }
    var weekStart by remember { mutableStateOf(thisWeek) }
    var day by remember { mutableStateOf<LocalDate?>(null) }
    var report by remember { mutableStateOf<Map<String, StudyDay>?>(null) }
    var reportError by remember { mutableStateOf(false) }

    LaunchedEffect(allowed) {
        if (!allowed) return@LaunchedEffect
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadStaffStudents(session) } }
            r.onSuccess { students = it }.onFailure { loadError = true }
        }
    }

    LaunchedEffect(day) {
        val d = day ?: return@LaunchedEffect
        report = null
        reportError = false
        val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadStudyDayForAll(session, d.toString()) } }
        r.onSuccess { report = it }.onFailure { reportError = true }
    }

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (!allowed) {
                Text(tr("این بخش فقط برای مدیر و معاون آموزشی است.", "This section is only for the principal and academic deputy."), style = MaterialTheme.typography.bodyLarge)
                return@Column
            }

            val chosenStudent = students?.firstOrNull { it.id == studentId }
            val chosenClass = code
            val subtitle = when {
                chosenClass == null -> tr("ابتدا کلاس را انتخاب کنید", "Choose a class first")
                chosenStudent == null -> classLabel(chosenClass)
                else -> "${chosenStudent.fullName} — ${classLabel(chosenClass)}"
            }

            StaffHeader(title = tr("گزارش مطالعه", "Study report"), subtitle = subtitle, onBack = {
                    when {
                        day != null -> day = null
                        chosenStudent != null -> studentId = null
                        chosenClass != null -> code = null
                        else -> onBack()
                    }
                })

            val s = students
            when {
                loadError -> Text(tr("اطلاعات بارگذاری نشد.", "Data failed to load."), color = scheme.error)
                s == null -> Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
                chosenClass == null -> ClassPicker(s) { code = it }
                chosenStudent == null -> {
                    val inClass = s.filter { (it.className ?: NO_CLASS) == chosenClass }
                    if (inClass.isEmpty()) Text(tr("در این کلاس هنوز دانش‌آموزی ثبت نشده است.", "No students are registered in this class yet."), color = scheme.onSurfaceVariant)
                    inClass.forEachIndexed { staggerIdx, st -> Box(Modifier.staggeredEnter(staggerIdx)) {
                        Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
                            TextButton(onClick = { studentId = st.id }, modifier = Modifier.fillMaxWidth()) { Text(st.fullName) }
                        }
                    } }
                }
                day == null -> {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { weekStart = weekStart.minusDays(7) }) { Text(tr("هفتهٔ قبل", "Previous week")) }
                        OutlinedButton(onClick = { weekStart = weekStart.plusDays(7) }, enabled = weekStart < thisWeek) { Text(tr("هفتهٔ بعد", "Next week")) }
                    }
                    Text(
                        tr("هفته از شنبه تا جمعه است (${StudyRules.WEEK_LENGTH.toString().fa()} روز).", "The week runs from Saturday to Friday (${StudyRules.WEEK_LENGTH.toString().fa()} days)."),
                        style = MaterialTheme.typography.bodySmall,
                        color = scheme.onSurfaceVariant,
                    )
                    (0 until StudyRules.WEEK_LENGTH).forEach { i ->
                        val d = weekStart.plusDays(i.toLong())
                        OutlinedButton(onClick = { day = d }, enabled = d <= today, modifier = Modifier.fillMaxWidth()) {
                            Text("${StudyRules.weekdayName(i)} • ${Jalali.full(d)}")
                        }
                    }
                }
                else -> {
                    val d = day ?: return@Column
                    val index = (d.toEpochDay() - weekStart.toEpochDay()).toInt()
                    Text(tr("گزارش ${StudyRules.weekdayName(index)} ${Jalali.full(d)}", "Report ${StudyRules.weekdayName(index)} ${Jalali.full(d)}"), style = MaterialTheme.typography.titleMedium)
                    when {
                        reportError -> Text(tr("گزارش مطالعه در دسترس نیست. اتصال را بررسی کنید.", "Study report is unavailable. Check your connection."), color = scheme.error)
                        report == null -> Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
                        chosenStudent == null -> Unit
                        else -> {
                            val r = report?.get(chosenStudent.id)
                            val lines = r?.hours.orEmpty().filter { it.value > 0 }.map { (id, h) ->
                                tr("${Subjects.name(id)}: ${h.toString().removeSuffix(".0").fa()} ساعت", "${Subjects.name(id)}: ${h.toString().removeSuffix(".0").fa()} hours")
                            }
                            Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
                                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                        Text(chosenStudent.fullName, style = MaterialTheme.typography.titleSmall)
                                        Text(
                                            if (r?.submitted == true) tr("ارسال شد", "Sent") else tr("ارسال نشد", "Not sent"),
                                            style = MaterialTheme.typography.labelMedium,
                                            color = if (r?.submitted == true) scheme.primary else scheme.error,
                                        )
                                    }
                                    Text(
                                        when {
                                            r?.submitted != true -> tr("گزارشی برای این روز ارسال نشده است.", "No report was sent for this day.")
                                            lines.isEmpty() -> tr("امروز مطالعه نداشته است.", "No study today.")
                                            else -> tr("${lines.joinToString(" • ")} (جمع ${(r?.total ?: 0.0).toString().removeSuffix(".0").fa()} ساعت)", "${lines.joinToString(" • ")} (total ${(r?.total ?: 0.0).toString().removeSuffix(".0").fa()} hours)")
                                        },
                                        style = MaterialTheme.typography.bodyMedium,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
