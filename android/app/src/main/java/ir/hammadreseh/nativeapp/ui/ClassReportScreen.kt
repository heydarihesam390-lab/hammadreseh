package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.activity.compose.BackHandler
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
import androidx.compose.material3.Scaffold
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
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.PrintReports
import ir.hammadreseh.nativeapp.StaffGrade
import ir.hammadreseh.nativeapp.StaffStudent
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.fa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale

/** Average on a 20-point scale: each grade is scaled to 20, then averaged (web `averageOf`). */
fun averageOf(grades: List<StaffGrade>): Double? {
    val valid = grades.filter { it.max > 0 }
    if (valid.isEmpty()) return null
    return valid.sumOf { (it.score / it.max) * 20 } / valid.size
}

/**
 * Class average report for the admin and the education deputy (web `ClassReport.tsx`).
 * Students are listed by average, highest first. Printing is not included on Android yet.
 */
@Composable
fun ClassReportScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var students by remember { mutableStateOf<List<StaffStudent>?>(null) }
    var grades by remember { mutableStateOf<List<StaffGrade>?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var code by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        scope.launch {
            val r = withContext(Dispatchers.IO) {
                runCatching { SupabaseApi.loadStaffStudents(session) to SupabaseApi.loadAllGrades(session) }
            }
            r.onSuccess { (s, g) ->
                students = s
                grades = g
            }.onFailure { loadError = true }
        }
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
            StaffHeader(title = tr("گزارش کلاس", "Class report"), subtitle = tr("معدل دانش‌آموزان", "Student averages"), onBack = onBack)

            val s = students
            val g = grades
            val chosen = code
            when {
                loadError -> Text(tr("اطلاعات بارگذاری نشد.", "Data failed to load."), color = scheme.error)
                s == null || g == null -> Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
                chosen == null -> ClassPicker(s) { code = it }
                else -> {
                    val byStudent = g.groupBy { it.studentId }
                    val inClass = s.filter { classKey(it) == chosen }
                        .map { it to averageOf(byStudent[it.id].orEmpty()) }
                        .sortedWith(
                            compareBy<Pair<StaffStudent, Double?>> { it.second == null }
                                .thenByDescending { it.second ?: 0.0 }
                                .thenBy { it.first.fullName },
                        )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        TextButton(onClick = { code = null }) { Text(tr("تغییر کلاس", "Change class")) }
                        Text(
                            tr("معدل کلاس ${if (chosen == NO_CLASS) tr("بدون کلاس", "No class") else classLabel(chosen)} • ${inClass.size.toString().fa()} دانش‌آموز", "Class average ${if (chosen == NO_CLASS) tr("بدون کلاس", "No class") else classLabel(chosen)} • ${inClass.size.toString().fa()} students"),
                            style = MaterialTheme.typography.titleMedium,
                        )
                    }
                    Text(
                        tr("معدل از میانگین نمره‌ها در مقیاس ۲۰ محاسبه شده است.", "Averages are calculated from grades on a 20-point scale."),
                        style = MaterialTheme.typography.bodySmall,
                        color = scheme.onSurfaceVariant,
                    )
                    val ctx = androidx.compose.ui.platform.LocalContext.current
                    TextButton(
                        onClick = {
                            PrintReports.printHtml(
                                ctx,
                                tr("گزارش کلاس", "Class report"),
                                PrintReports.classHtml(
                                    if (chosen == NO_CLASS) tr("بدون کلاس", "No class") else classLabel(chosen),
                                    inClass.map { (st, avg) -> st.fullName to avg },
                                ),
                            )
                        },
                        enabled = inClass.isNotEmpty(),
                    ) { Text(tr("چاپ گزارش کلاس", "Print class report")) }
                    if (inClass.isEmpty()) Text(tr("دانش‌آموزی در این کلاس ثبت نشده است.", "No students are registered in this class."), color = scheme.onSurfaceVariant)
                    inClass.forEachIndexed { i, (student, avg) ->
                        Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
                            Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                                Text((i + 1).toString().fa(), style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(end = 12.dp))
                                Text(student.fullName, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.fillMaxWidth(0.6f))
                                Text(
                                    avg?.let { String.format(Locale.US, "%.2f", it).fa() } ?: "—",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = scheme.primary,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun classKey(s: StaffStudent): String = s.className ?: NO_CLASS
