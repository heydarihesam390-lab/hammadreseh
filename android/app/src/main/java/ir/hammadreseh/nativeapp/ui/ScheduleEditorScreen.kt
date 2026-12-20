package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import ir.hammadreseh.nativeapp.fa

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
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.TimetableLesson
import ir.hammadreseh.nativeapp.TimetableSlot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** School days in the stored timetable (web `SCHOOL_DAYS`): Saturday to Wednesday. */
private const val SCHOOL_DAYS = 5
private val SCHOOL_DAY_NAMES get() = listOf(tr("شنبه", "Saturday"), tr("یکشنبه", "Sunday"), tr("دوشنبه", "Monday"), tr("سه‌شنبه", "Tuesday"), tr("چهارشنبه", "Wednesday"))

/**
 * Weekly schedule editor for the education deputy (and admin), matching web `ScheduleEditor.tsx`.
 * The user picks a class first, then edits that class's timetable only. Split periods are kept as they are and can be removed.
 */
@Composable
fun ScheduleEditorScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val scheme = MaterialTheme.colorScheme

    var classCode by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    var draft by remember { mutableStateOf<List<List<TimetableSlot>>>(emptyList()) }
    var dirty by remember { mutableStateOf(false) }
    var saving by remember { mutableStateOf(false) }

    fun message(text: String) {
        scope.launch { snackbar.showSnackbar(text) }
    }

    fun pickClass(code: String) {
        classCode = code
        loading = true
        dirty = false
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadTimetable(session, code) } }
            loading = false
            draft = List(SCHOOL_DAYS) { d -> r.getOrNull()?.getOrNull(d)?.toList() ?: emptyList() }
            if (r.isFailure) message(tr("برنامه بارگذاری نشد.", "Schedule failed to load."))
        }
    }

    fun leaveClass() {
        classCode = null
        draft = emptyList()
        dirty = false
    }

    /** Replaces one day with an edited copy. */
    fun editDay(d: Int, change: (MutableList<TimetableSlot>) -> Unit) {
        draft = draft.mapIndexed { i, day ->
            if (i == d) day.toMutableList().also(change) else day
        }
        dirty = true
    }

    fun setLesson(d: Int, i: Int, patch: (TimetableLesson) -> TimetableLesson) {
        editDay(d) { day ->
            val cur = day.getOrNull(i) ?: return@editDay
            if (cur.isSplit) return@editDay
            day[i] = TimetableSlot(listOf(patch(cur.halves.first())))
        }
    }

    fun save() {
        val code = classCode ?: return
        saving = true
        scope.launch {
            val res = withContext(Dispatchers.IO) { runCatching { SupabaseApi.saveClassTimetable(session, code, draft) } }
            saving = false
            if (res.isSuccess) {
                dirty = false
                message(tr("برنامه ذخیره شد.", "Schedule saved."))
            } else {
                message(tr("برنامه ذخیره نشد. اتصال یا دسترسی را بررسی کنید.", "Schedule not saved. Check your connection or access."))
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
            StaffHeader(title = if (classCode == null) tr("برنامهٔ هفتگی", "Weekly schedule") else tr("ویرایش برنامهٔ ${classLabel(classCode!!)}", "Edit schedule of ${classLabel(classCode!!)}"), subtitle = "", onBack = if (classCode == null) onBack else ::leaveClass)

            val code = classCode
            if (code == null) {
                Text(tr("ابتدا کلاس را انتخاب کنید. برنامهٔ هر کلاس جداگانه ویرایش می‌شود.", "Choose a class first. Each class schedule is edited separately."), style = MaterialTheme.typography.bodyMedium)
                CLASS_GROUPS.forEach { (grade, codes) ->
                    Text(tr("پایهٔ ${grade.toString().fa()}", "Grade ${grade.toString().fa()}"), style = MaterialTheme.typography.titleMedium)
                    codes.forEach { c ->
                        OutlinedButton(onClick = { pickClass(c) }, modifier = Modifier.fillMaxWidth()) {
                            Text(tr("کلاس $c", "Class $c"))
                        }
                    }
                }
                return@Column
            }

            if (loading) {
                Text(tr("در حال بارگذاری…", "Loading…"))
                return@Column
            }

            OutlinedButton(onClick = { leaveClass() }) { Text(tr("تغییر کلاس", "Change class")) }

            draft.forEachIndexed { d, day ->
                Text(SCHOOL_DAY_NAMES[d], style = MaterialTheme.typography.titleMedium)
                if (day.isEmpty()) {
                    Text(tr("برای این روز زنگی ثبت نشده است.", "No periods recorded for this day."), style = MaterialTheme.typography.bodyMedium, color = scheme.onSurfaceVariant)
                }
                day.forEachIndexed { i, slot ->
                    Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceVariant), modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (slot.isSplit) {
                                Text(
                                    tr("دو نیم‌زنگ: ${subjectName(slot.halves[0].subjectId)} و ${subjectName(slot.halves[1].subjectId)} (در این ویرایشگر تغییر نمی‌کند)", "Two half-periods: ${subjectName(slot.halves[0].subjectId)} and ${subjectName(slot.halves[1].subjectId)} (not changed in this editor)"),
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                            } else {
                                val lesson = slot.halves.first()
                                SubjectPicker(lesson.subjectId) { id -> setLesson(d, i) { it.copy(subjectId = id) } }
                                OutlinedTextField(
                                    value = lesson.topic,
                                    onValueChange = { v -> setLesson(d, i) { it.copy(topic = v) } },
                                    label = { Text(tr("موضوع", "Topic")) },
                                    placeholder = { Text(tr("موضوع درس (اختیاری)", "Lesson topic (optional)")) },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth(),
                                )
                                OutlinedTextField(
                                    value = lesson.teacher.orEmpty(),
                                    onValueChange = { v -> setLesson(d, i) { it.copy(teacher = v) } },
                                    label = { Text(tr("دبیر", "Teacher")) },
                                    placeholder = { Text(tr("دبیر این کلاس", "Teacher of this class")) },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth(),
                                )
                                OutlinedTextField(
                                    value = lesson.note.orEmpty(),
                                    onValueChange = { v -> setLesson(d, i) { it.copy(note = v) } },
                                    label = { Text(tr("یادداشت", "Note")) },
                                    placeholder = { Text(tr("یادداشت (اختیاری)", "Note (optional)")) },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth(),
                                )
                            }
                            TextButton(onClick = { editDay(d) { it.removeAt(i) } }) {
                                Icon(Icons.Filled.Delete, contentDescription = null)
                                Text(tr("حذف زنگ", "Remove period"))
                            }
                        }
                    }
                }
                OutlinedButton(onClick = {
                    editDay(d) { it.add(TimetableSlot(listOf(TimetableLesson(subjectId = Subjects.all().firstOrNull()?.first ?: "", topic = "", note = null, teacher = null)))) }
                }) { Text(tr("افزودن زنگ", "Add period")) }
            }

            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Button(onClick = { save() }, enabled = dirty && !saving) {
                    Text(if (saving) tr("در حال ذخیره…", "Saving…") else tr("ذخیرهٔ برنامه", "Save schedule"))
                }
            }
        }
    }
}

private fun subjectName(id: String): String =
    Subjects.all().firstOrNull { it.first == id }?.second ?: id

/** Subject choice as a drop-down, from the same list web uses (`SUBJECTS`). */
@Composable
private fun SubjectPicker(value: String, onPick: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Column {
        OutlinedButton(onClick = { open = true }, modifier = Modifier.fillMaxWidth()) {
            Text(tr("درس: ${subjectName(value)}", "Subject: ${subjectName(value)}"))
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            Subjects.all().forEach { (id, name) ->
                DropdownMenuItem(text = { Text(name) }, onClick = {
                    open = false
                    onPick(id)
                })
            }
        }
    }
}
