package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.combinedClickable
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
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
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
import ir.hammadreseh.nativeapp.Jalali
import ir.hammadreseh.nativeapp.StaffAttendanceRow
import ir.hammadreseh.nativeapp.StaffStudent
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.fa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset

/** Who opens the screen. Web: admin and teachers take attendance; the admin also manages it; deputies manage it per student. */
enum class AttendanceMode { ADMIN, TEACHER, DEPUTY }

private val ATT_PERIODS get() = listOf(tr("زنگ اول", "1st period"), tr("زنگ دوم", "2nd period"), tr("زنگ سوم", "3rd period"), tr("زنگ چهارم", "4th period"))
private val ATT_KINDS get() = listOf("late" to tr("تاخیر", "Late"), "excused" to tr("غیبت موجه", "Excused absence"), "unexcused" to tr("غیبت ناموجه", "Unexcused absence"))

private fun classKey(s: StaffStudent): String = s.className ?: NO_CLASS

private fun kindKey(r: StaffAttendanceRow): String = when {
    r.kind == "late" -> "late"
    r.excused -> "excused"
    else -> "unexcused"
}

private fun tehranToday(): LocalDate = LocalDate.now(ZoneId.of("Asia/Tehran"))

/** Attendance for staff (web `StaffAttendance.tsx` and the per-student panel in `Deputy.tsx`). */
@Composable
fun StaffAttendanceScreen(session: AuthSession, mode: AttendanceMode, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val scheme = MaterialTheme.colorScheme

    var students by remember { mutableStateOf<List<StaffStudent>?>(null) }
    var rows by remember { mutableStateOf<List<StaffAttendanceRow>?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var tab by remember { mutableStateOf(if (mode == AttendanceMode.DEPUTY) 1 else 0) }

    fun load() {
        scope.launch {
            val r = withContext(Dispatchers.IO) {
                runCatching { SupabaseApi.loadStaffStudents(session) to SupabaseApi.loadAllAttendance(session) }
            }
            r.onSuccess { (s, a) ->
                students = s
                rows = a
                loadError = false
            }.onFailure { loadError = true }
        }
    }

    LaunchedEffect(Unit) { load() }

    fun message(text: String) {
        scope.launch { snackbar.showSnackbar(text) }
    }

    val subtitle = when (mode) {
        AttendanceMode.ADMIN -> tr("ثبت و مدیریت کلاس‌ها", "Record and manage classes")
        AttendanceMode.TEACHER -> tr("ثبت حضور", "Record attendance")
        AttendanceMode.DEPUTY -> tr("غیبت‌ها", "Absences")
    }

    Scaffold(snackbarHost = { SnackbarHost(snackbar) }) { padding ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            StaffHeader(title = tr("حضور و غیاب", "Attendance"), subtitle = subtitle, onBack = onBack)

            if (mode == AttendanceMode.ADMIN) {
                StaffSegmented(
                    options = listOf(tr("ثبت حضور", "Record attendance"), tr("مدیریت", "Manage")),
                    selected = tab,
                    onSelect = { tab = it },
                )
            }

            val s = students
            val r = rows
            when {
                loadError -> Text(tr("اطلاعات بارگذاری نشد.", "Data failed to load."), color = scheme.error)
                s == null || r == null -> Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
                tab == 0 && mode != AttendanceMode.DEPUTY -> TakeAttendance(
                    session = session,
                    students = s,
                    rows = r,
                    onMessage = { message(it) },
                    onChanged = { load() },
                )
                else -> ManageAttendance(
                    session = session,
                    students = s,
                    rows = r,
                    canMoveClass = mode == AttendanceMode.ADMIN,
                    onMessage = { message(it) },
                    onChanged = { load() },
                )
            }
        }
    }
}

@Composable
fun ClassPicker(students: List<StaffStudent>, onPick: (String) -> Unit) {
    val counts = students.groupingBy { classKey(it) }.eachCount()
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(tr("ابتدا کلاس را انتخاب کنید.", "Choose a class first."), style = MaterialTheme.typography.bodyMedium)
        CLASS_GROUPS.forEach { (grade, codes) ->
            Text(tr("پایهٔ ${grade.toString().fa()}", "Grade ${grade.toString().fa()}"), style = MaterialTheme.typography.labelMedium)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                codes.forEach { code ->
                    FilterChip(
                        selected = false,
                        onClick = { onPick(code) },
                        label = { Text("${classLabel(code)} (${(counts[code] ?: 0).toString().fa()})") },
                    )
                }
            }
        }
        val none = counts[NO_CLASS] ?: 0
        if (none > 0) {
            FilterChip(selected = false, onClick = { onPick(NO_CLASS) }, label = { Text(tr("بدون کلاس (${none.toString().fa()})", "No class (${none.toString().fa()})")) })
        }
    }
}

@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
@Composable
private fun TakeAttendance(
    session: AuthSession,
    students: List<StaffStudent>,
    rows: List<StaffAttendanceRow>,
    onMessage: (String) -> Unit,
    onChanged: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var cls by remember { mutableStateOf<String?>(null) }
    var onDate by remember { mutableStateOf(tehranToday()) }
    var period by remember { mutableStateOf(1) }
    var busy by remember { mutableStateOf(false) }

    val chosen = cls
    if (chosen == null) {
        ClassPicker(students) { cls = it }
        return
    }

    val classStudents = students.filter { classKey(it) == chosen }
    // Each student's status for the chosen day and period. A late arrival counts as present.
    val slot = rows.filter { it.onDate == onDate && it.period == period }.associateBy { it.studentId }
    val initial: Map<String, Boolean> = classStudents.associate { it.id to (slot[it.id]?.kind == "absent") }
    var draft by remember(initial) { mutableStateOf(initial) }
    val changed = draft.keys.filter { draft[it] != initial[it] }

    fun save() {
        busy = true
        scope.launch {
            val failed = withContext(Dispatchers.IO) {
                var f = 0
                for (id in changed) {
                    val existing = rows.firstOrNull { it.studentId == id && it.onDate == onDate && it.period == period }
                    val absent = draft[id] == true
                    val res = runCatching {
                        when {
                            absent && existing != null -> SupabaseApi.updateAttendanceRecord(session, existing.id, "absent", false)
                            absent -> SupabaseApi.saveAttendanceRecord(session, id, onDate.toString(), period, "absent", false)
                            existing != null -> SupabaseApi.deleteAttendanceRecord(session, existing.id)
                            else -> Unit
                        }
                    }
                    if (res.isFailure) f++
                }
                f
            }
            busy = false
            onMessage(if (failed > 0) tr("${failed.toString().fa()} مورد ذخیره نشد.", "${failed.toString().fa()} item(s) not saved.") else tr("حضور و غیاب ذخیره شد.", "Attendance saved."))
            onChanged()
        }
    }

    Row(verticalAlignment = Alignment.CenterVertically) {
        TextButton(onClick = { cls = null }) { Text(tr("همهٔ کلاس‌ها", "All classes")) }
        Text(if (chosen == NO_CLASS) tr("بدون کلاس", "No class") else classLabel(chosen), style = MaterialTheme.typography.titleMedium)
    }

    Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainer), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            DatePickerField(label = tr("تاریخ", "Date"), value = onDate, onChange = { onDate = it })
            Text(tr("زنگ", "Period"), style = MaterialTheme.typography.labelLarge)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                ATT_PERIODS.forEachIndexed { i, name ->
                    FilterChip(selected = period == i + 1, onClick = { period = i + 1 }, label = { Text(name) })
                }
            }
        }
    }

    if (classStudents.isEmpty()) {
        Text(tr("هنوز دانش‌آموزی در این کلاس ثبت نشده است.", "No students are registered in this class yet."), color = scheme.onSurfaceVariant)
    }
    // Multi-selection: long-press a student to start, tap others to add or remove, then mark them in bulk.
    var picked by remember(chosen, onDate, period) { mutableStateOf(setOf<String>()) }
    if (picked.isNotEmpty()) {
        Card(colors = CardDefaults.cardColors(containerColor = scheme.secondaryContainer), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Text(
                    tr("${picked.size.toString().fa()} دانش‌آموز انتخاب شده", "${picked.size} student(s) selected"),
                    style = MaterialTheme.typography.titleSmall,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    TextButton(onClick = { draft = draft + picked.associateWith { false }; picked = emptySet() }) { Text(tr("علامت حاضر", "Mark present")) }
                    TextButton(onClick = { draft = draft + picked.associateWith { true }; picked = emptySet() }) { Text(tr("علامت غایب", "Mark absent")) }
                    TextButton(onClick = { picked = classStudents.map { it.id }.toSet() }) { Text(tr("انتخاب همه", "Select all")) }
                    TextButton(onClick = { picked = emptySet() }) { Text(tr("لغو", "Clear")) }
                }
            }
        }
    }
    classStudents.forEach { s ->
        val absent = draft[s.id] == true
        val isPicked = s.id in picked
        Card(
            colors = CardDefaults.cardColors(containerColor = if (isPicked) scheme.secondaryContainer else scheme.surfaceContainerLow),
            modifier = Modifier.fillMaxWidth().combinedClickable(
                onClick = { if (picked.isNotEmpty()) picked = if (isPicked) picked - s.id else picked + s.id },
                onLongClick = { picked = picked + s.id },
            ),
        ) {
            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(s.fullName, style = MaterialTheme.typography.bodyLarge)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = !absent,
                        onClick = { draft = draft + (s.id to false) },
                        label = { Text(tr("حاضر", "Present")) },
                    )
                    FilterChip(
                        selected = absent,
                        onClick = { draft = draft + (s.id to true) },
                        label = { Text(tr("غایب", "Absent")) },
                    )
                }
            }
        }
    }

    Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        TextButton(onClick = { draft = initial }, enabled = changed.isNotEmpty() && !busy) { Text(tr("لغو تغییرات", "Discard changes")) }
        Button(onClick = { save() }, enabled = changed.isNotEmpty() && !busy) { Text(tr("ذخیرهٔ حضور و غیاب", "Save attendance")) }
    }
}

@Composable
private fun ManageAttendance(
    session: AuthSession,
    students: List<StaffStudent>,
    rows: List<StaffAttendanceRow>,
    canMoveClass: Boolean,
    onMessage: (String) -> Unit,
    onChanged: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var cls by remember { mutableStateOf<String?>(null) }
    var studentId by remember { mutableStateOf<String?>(null) }
    var newDate by remember { mutableStateOf(tehranToday()) }
    var newPeriod by remember { mutableStateOf(1) }
    var newKind by remember { mutableStateOf("late") }
    var classMenu by remember { mutableStateOf(false) }

    val chosen = cls
    if (chosen == null) {
        ClassPicker(students) { cls = it; studentId = null }
        return
    }

    val inClass = students.filter { classKey(it) == chosen }
    val student = students.firstOrNull { it.id == studentId }
    val records = rows.filter { it.studentId == studentId }
        .sortedWith(compareByDescending<StaffAttendanceRow> { it.onDate }.thenBy { it.period })

    fun changeKind(r: StaffAttendanceRow, key: String) {
        scope.launch {
            val res = withContext(Dispatchers.IO) {
                runCatching { SupabaseApi.updateAttendanceRecord(session, r.id, if (key == "late") "late" else "absent", key == "excused") }
            }
            onMessage(if (res.isSuccess) tr("ویرایش شد.", "Edited.") else tr("ویرایش انجام نشد.", "Edit failed."))
            if (res.isSuccess) onChanged()
        }
    }

    fun removeRecord(r: StaffAttendanceRow) {
        scope.launch {
            val res = withContext(Dispatchers.IO) { runCatching { SupabaseApi.deleteAttendanceRecord(session, r.id) } }
            onMessage(if (res.isSuccess) tr("حذف شد.", "Deleted.") else tr("حذف انجام نشد.", "Deletion failed."))
            if (res.isSuccess) onChanged()
        }
    }

    fun addRecord(sid: String) {
        scope.launch {
            val res = withContext(Dispatchers.IO) {
                runCatching {
                    SupabaseApi.saveAttendanceRecord(
                        session, sid, newDate.toString(), newPeriod,
                        if (newKind == "late") "late" else "absent",
                        newKind == "excused",
                    )
                }
            }
            onMessage(if (res.isSuccess) tr("ثبت شد.", "Saved.") else tr("ثبت انجام نشد.", "Save failed."))
            if (res.isSuccess) onChanged()
        }
    }

    fun moveClass(sid: String, code: String?) {
        scope.launch {
            val res = withContext(Dispatchers.IO) { runCatching { SupabaseApi.setStudentClassCode(session, sid, code) } }
            onMessage(if (res.isSuccess) tr("کلاس تغییر کرد.", "Class changed.") else tr("تغییر کلاس انجام نشد.", "Class change failed."))
            if (res.isSuccess) onChanged()
        }
    }

    Row(verticalAlignment = Alignment.CenterVertically) {
        TextButton(onClick = { cls = null; studentId = null }) { Text(tr("همهٔ کلاس‌ها", "All classes")) }
        Text(if (chosen == NO_CLASS) tr("بدون کلاس", "No class") else classLabel(chosen), style = MaterialTheme.typography.titleMedium)
    }

    if (inClass.isEmpty()) Text(tr("دانش‌آموزی در این کلاس نیست.", "No student is in this class."), color = scheme.onSurfaceVariant)
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
        inClass.forEach { s ->
            FilterChip(selected = s.id == studentId, onClick = { studentId = s.id }, label = { Text(s.fullName) })
        }
    }

    if (student != null) {
        Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainer), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(student.fullName, style = MaterialTheme.typography.titleMedium)
                if (canMoveClass) {
                    Column {
                        OutlinedButton(onClick = { classMenu = true }) {
                            Text(tr("کلاس: ${student.className?.let { classLabel(it) } ?: tr("بدون کلاس", "No class")}", "Classes: ${student.className?.let { classLabel(it) } ?: tr("بدون کلاس", "No class")}"))
                        }
                        DropdownMenu(expanded = classMenu, onDismissRequest = { classMenu = false }) {
                            CLASS_GROUPS.flatMap { it.second }.forEach { code ->
                                DropdownMenuItem(
                                    text = { Text(classLabel(code)) },
                                    onClick = {
                                        classMenu = false
                                        moveClass(student.id, code)
                                    },
                                )
                            }
                            DropdownMenuItem(
                                text = { Text(tr("بدون کلاس", "No class")) },
                                onClick = {
                                    classMenu = false
                                    moveClass(student.id, null)
                                },
                            )
                        }
                    }
                }

                if (records.isEmpty()) Text(tr("موردی ثبت نشده است.", "Nothing recorded."), color = scheme.onSurfaceVariant)
                records.forEach { r ->
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                "${Jalali.full(r.onDate)} • ${ATT_PERIODS.getOrElse(r.period - 1) { "" }}",
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier.fillMaxWidth(0.7f),
                            )
                            TextButton(onClick = { removeRecord(r) }) { Text(tr("حذف", "Delete")) }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                            ATT_KINDS.forEach { (key, label) ->
                                FilterChip(selected = kindKey(r) == key, onClick = { changeKind(r, key) }, label = { Text(label) })
                            }
                        }
                    }
                }

                Text(tr("افزودن مورد جدید", "Add new item"), style = MaterialTheme.typography.labelLarge)
                DatePickerField(label = tr("تاریخ", "Date"), value = newDate, onChange = { newDate = it })
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                    ATT_PERIODS.forEachIndexed { i, name ->
                        FilterChip(selected = newPeriod == i + 1, onClick = { newPeriod = i + 1 }, label = { Text(name) })
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                    ATT_KINDS.forEach { (key, label) ->
                        FilterChip(selected = newKind == key, onClick = { newKind = key }, label = { Text(label) })
                    }
                }
                Button(onClick = { addRecord(student.id) }) { Text(tr("افزودن", "Add")) }
            }
        }
    }
}

