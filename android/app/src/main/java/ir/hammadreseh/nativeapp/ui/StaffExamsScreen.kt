package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import ir.hammadreseh.nativeapp.enDigits
import ir.hammadreseh.nativeapp.Jalali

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
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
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
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.ExamItem
import ir.hammadreseh.nativeapp.ExamSchedule
import ir.hammadreseh.nativeapp.StaffExamInput
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.fa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate

/** Kinds and labels, as web `EXAM_KIND_LABEL`. */
private val EXAM_KINDS get() = listOf(
    "monthly" to tr("امتحان ماهانه", "Monthly exam"),
    "term1" to tr("امتحان ترم اول", "First-term exam"),
    "term2" to tr("امتحان ترم دوم", "Second-term exam"),
    "quiz" to tr("امتحان تستی", "Multiple-choice test"),
    "other" to tr("سایر", "Other"),
)

private fun kindTitle(kind: String, kindLabel: String): String =
    if (kind == "other") kindLabel.ifBlank { tr("سایر", "Other") } else EXAM_KINDS.firstOrNull { it.first == kind }?.second ?: kindLabel

/** One editable exam day. Lesson numbers stay as typed until save. */
private class ExamRow(
    val date: LocalDate = LocalDate.now(),
    val book: String = "",
    val from: String = "",
    val to: String = "",
)

/**
 * Exam schedule editor and list for admin and both deputies, matching web `ExamSchedule.tsx`.
 * Empty class selection means every class.
 */
@Composable
fun StaffExamsScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val scheme = MaterialTheme.colorScheme

    var tab by remember { mutableStateOf(0) }
    var items by remember { mutableStateOf<List<ExamSchedule>?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var editingId by remember { mutableStateOf<String?>(null) }
    var kind by remember { mutableStateOf("monthly") }
    var kindLabel by remember { mutableStateOf("") }
    var picked by remember { mutableStateOf<List<String>>(emptyList()) }
    var notes by remember { mutableStateOf("") }
    var rows by remember { mutableStateOf(listOf(ExamRow())) }
    var busy by remember { mutableStateOf(false) }
    var pendingDelete by remember { mutableStateOf<ExamSchedule?>(null) }

    fun message(text: String) {
        scope.launch { snackbar.showSnackbar(text) }
    }

    fun load() {
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadAllExamSchedules(session) } }
            r.onSuccess {
                items = it
                loadError = false
            }.onFailure { loadError = true }
        }
    }

    LaunchedEffect(Unit) { load() }

    fun resetForm() {
        editingId = null
        kind = "monthly"
        kindLabel = ""
        picked = emptyList()
        notes = ""
        rows = listOf(ExamRow())
    }

    fun startEdit(s: ExamSchedule) {
        editingId = s.id
        kind = s.kind
        kindLabel = s.kindLabel
        picked = s.classes
        notes = s.notes
        rows = s.items.map { ExamRow(it.date, it.book, it.lessonFrom.toString(), it.lessonTo.toString()) }
        tab = 0
    }

    fun setRow(idx: Int, row: ExamRow) {
        rows = rows.mapIndexed { i, r -> if (i == idx) row else r }
    }

    fun save() {
        if (kind == "other" && kindLabel.isBlank()) return message(tr("نوع برنامه را بنویسید.", "Enter the schedule type."))
        val parsed = mutableListOf<ExamItem>()
        for (r in rows) {
            val from = r.from.enDigits().trim().toIntOrNull()
            val to = r.to.enDigits().trim().toIntOrNull()
            if (r.book.isBlank()) return message(tr("تاریخ و کتاب هر روز را کامل کنید.", "Complete the date and book for each day."))
            if (from == null || to == null || from < 1 || to < from) {
                return message(tr("شمارهٔ درس‌ها را درست وارد کنید (از ۱ و بزرگ‌تر یا برابر «از»).", "Enter the lesson numbers correctly (from 1, and greater than or equal to from)."))
            }
            parsed += ExamItem(date = r.date, book = r.book.trim(), lessonFrom = from, lessonTo = to)
        }
        val classes = CLASS_GROUPS.flatMap { it.second }.filter { it in picked }
        val input = StaffExamInput(kind = kind, kindLabel = kindLabel.trim(), classes = classes, notes = notes.trim(), items = parsed)
        val target = editingId
        busy = true
        scope.launch {
            val res = withContext(Dispatchers.IO) { runCatching { SupabaseApi.saveExamSchedule(session, target, input) } }
            busy = false
            if (res.isSuccess) {
                resetForm()
                load()
                tab = 1
                message(if (target != null) tr("تغییرات ذخیره شد", "Changes saved") else tr("برنامهٔ امتحانی ثبت شد", "Exam schedule saved"))
            } else {
                message(res.exceptionOrNull()?.message ?: tr("ذخیرهٔ برنامه انجام نشد.", "Schedule save failed."))
            }
        }
    }

    fun remove(s: ExamSchedule) {
        pendingDelete = null
        scope.launch {
            val res = withContext(Dispatchers.IO) { runCatching { SupabaseApi.deleteExamSchedule(session, s.id) } }
            if (res.isSuccess) {
                message(tr("برنامه حذف شد", "Schedule deleted"))
                load()
            } else {
                message(tr("حذف انجام نشد.", "Deletion failed."))
            }
        }
    }

    Scaffold(snackbarHost = { SnackbarHost(snackbar) }) { padding ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            StaffHeader(title = tr("برنامه امتحانی", "Exam schedule"), subtitle = tr("ثبت و مشاهدهٔ برنامه", "Add and view schedule"), onBack = onBack)

            StaffSegmented(
                options = listOf(if (editingId != null) tr("ویرایش برنامه", "Edit schedule") else tr("ثبت برنامه جدید", "Add new schedule"), tr("برنامه‌های ثبت‌شده", "Recorded schedules")),
                selected = tab,
                onSelect = { tab = it },
            )

            if (tab == 0) {
                Text(tr("نوع برنامه", "Schedule type"), style = MaterialTheme.typography.labelLarge)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                    EXAM_KINDS.forEach { (key, label) ->
                        FilterChip(selected = kind == key, onClick = { kind = key }, label = { Text(label) })
                    }
                }
                if (kind == "other") {
                    OutlinedTextField(
                        value = kindLabel,
                        onValueChange = { kindLabel = it },
                        label = { Text(tr("نوع برنامه", "Schedule type")) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }

                Text(tr("کلاس‌ها (بدون انتخاب، برای همه)", "Classes (none selected = all)"), style = MaterialTheme.typography.labelLarge)
                CLASS_GROUPS.forEach { (grade, codes) ->
                    Text(tr("پایهٔ ${grade.toString().fa()}", "Grade ${grade.toString().fa()}"), style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                        codes.forEach { code ->
                            FilterChip(
                                selected = code in picked,
                                onClick = { picked = if (code in picked) picked - code else picked + code },
                                label = { Text(classLabel(code)) },
                            )
                        }
                    }
                }

                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text(tr("یادداشت (اختیاری)", "Note (optional)")) },
                    modifier = Modifier.fillMaxWidth(),
                )

                Text(tr("روزهای امتحان", "Exam days"), style = MaterialTheme.typography.titleMedium)
                rows.forEachIndexed { idx, r ->
                    Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceVariant), modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                DatePickerField(
                                    label = tr("تاریخ", "Date"),
                                    value = r.date,
                                    onChange = { setRow(idx, ExamRow(it, r.book, r.from, r.to)) },
                                )
                                Text(
                                    dayName(r.date),
                                    modifier = Modifier.padding(start = 8.dp),
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                                if (rows.size > 1) {
                                    IconButton(onClick = { rows = rows.filterIndexed { i, _ -> i != idx } }) {
                                        Icon(Icons.Filled.Delete, contentDescription = tr("حذف روز", "Delete day"))
                                    }
                                }
                            }
                            OutlinedTextField(
                                value = r.book,
                                onValueChange = { setRow(idx, ExamRow(r.date, it, r.from, r.to)) },
                                label = { Text(tr("کتاب / درس", "Book / lesson")) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    value = r.from.fa(),
                                    onValueChange = { setRow(idx, ExamRow(r.date, r.book, it.filter(Char::isDigit), r.to)) },
                                    label = { Text(tr("درس از", "Lessons from")) },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                )
                                OutlinedTextField(
                                    value = r.to.fa(),
                                    onValueChange = { setRow(idx, ExamRow(r.date, r.book, r.from, it.filter(Char::isDigit))) },
                                    label = { Text(tr("تا درس", "to lesson")) },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                )
                            }
                        }
                    }
                }
                OutlinedButton(onClick = { rows = rows + ExamRow() }, modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.Filled.Add, contentDescription = null)
                    Text(tr("افزودن روز", "Add day"))
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { save() }, enabled = !busy) {
                        Text(if (editingId != null) tr("ذخیرهٔ تغییرات", "Save changes") else tr("ثبت برنامه", "Add schedule"))
                    }
                    if (editingId != null) {
                        TextButton(onClick = { resetForm() }) { Text(tr("انصراف", "Cancel")) }
                    }
                }
            } else {
                val list = items
                when {
                    loadError -> Text(tr("بارگذاری برنامه‌ها انجام نشد.", "Failed to load schedules."), color = scheme.error)
                    list == null -> Text(tr("در حال بارگذاری…", "Loading…"))
                    list.isEmpty() -> Text(tr("برنامهٔ امتحانی ثبت نشده است.", "No exam schedule has been added."), color = scheme.onSurfaceVariant)
                    else -> list.forEachIndexed { staggerIdx, s -> Box(Modifier.staggeredEnter(staggerIdx)) {
                        Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceVariant), modifier = Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        kindTitle(s.kind, s.kindLabel),
                                        style = MaterialTheme.typography.titleMedium,
                                        modifier = Modifier.weight(1f),
                                    )
                                    IconButton(onClick = { startEdit(s) }) { Icon(Icons.Filled.Edit, contentDescription = tr("ویرایش", "Edit")) }
                                    IconButton(onClick = { pendingDelete = s }) { Icon(Icons.Filled.Delete, contentDescription = tr("حذف", "Delete")) }
                                }
                                Text(
                                    if (s.classes.isEmpty()) tr("همه کلاس‌ها", "All classes") else s.classes.joinToString(tr("، ", ", ")) { classLabel(it) },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = scheme.onSurfaceVariant,
                                )
                                s.items.forEach { i ->
                                    Text(
                                        tr("${dayName(i.date)} ${Jalali.full(i.date)} — ${i.book} — درس ${i.lessonFrom.toString().fa()} تا ${i.lessonTo.toString().fa()}", "${dayName(i.date)} ${Jalali.full(i.date)} — ${i.book} — lesson ${i.lessonFrom.toString().fa()} to ${i.lessonTo.toString().fa()}"),
                                        style = MaterialTheme.typography.bodyMedium,
                                    )
                                }
                                if (s.notes.isNotBlank()) Text(s.notes, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    } }
                }
            }
        }
    }

    pendingDelete?.let { s ->
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text(tr("حذف برنامه", "Delete schedule")) },
            text = { Text(tr("«${kindTitle(s.kind, s.kindLabel)}» حذف شود؟", "«${kindTitle(s.kind, s.kindLabel)}» be deleted?")) },
            confirmButton = { TextButton(onClick = { remove(s) }) { Text(tr("حذف", "Delete")) } },
            dismissButton = { TextButton(onClick = { pendingDelete = null }) { Text(tr("انصراف", "Cancel")) } },
        )
    }
}

private fun dayName(d: LocalDate): String = when (d.dayOfWeek) {
    java.time.DayOfWeek.SATURDAY -> tr("شنبه", "Saturday")
    java.time.DayOfWeek.SUNDAY -> tr("یکشنبه", "Sunday")
    java.time.DayOfWeek.MONDAY -> tr("دوشنبه", "Monday")
    java.time.DayOfWeek.TUESDAY -> tr("سه‌شنبه", "Tuesday")
    java.time.DayOfWeek.WEDNESDAY -> tr("چهارشنبه", "Wednesday")
    java.time.DayOfWeek.THURSDAY -> tr("پنجشنبه", "Thursday")
    java.time.DayOfWeek.FRIDAY -> tr("جمعه", "Friday")
}
