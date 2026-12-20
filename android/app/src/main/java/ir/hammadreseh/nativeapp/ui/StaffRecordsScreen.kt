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
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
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
import ir.hammadreseh.nativeapp.GradeInput
import ir.hammadreseh.nativeapp.GradeKinds
import ir.hammadreseh.nativeapp.GradeRow
import ir.hammadreseh.nativeapp.PointRow
import ir.hammadreseh.nativeapp.Role
import ir.hammadreseh.nativeapp.StaffStudent
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.fa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate

enum class RecordsSection { GRADES, POINTS }

/** Grade types in web picker order (`GRADE_KIND_GROUPS`). */
private val GRADE_KIND_GROUPS get() = listOf(
    tr("کلاسی", "Class") to listOf("class_score", "class_activity", "question"),
    tr("امتحانی", "Exam") to listOf("exam", "monthly_test", "midterm_test", "term1_test", "term2_test"),
)

private const val SCHOOL = ""

/** 20.0 → "20", 2.5 → "2.5" (web shows whole numbers without a decimal point). */
private fun numText(d: Double): String = if (d % 1.0 == 0.0) d.toLong().toString() else d.toString()

/**
 * Grades and points for one student at a time (web `Admin.tsx` and `Deputy.tsx`).
 * Admin: every subject, school points too. Teacher: their own subject. Upbringing deputy: points only.
 * Education deputy: grades are read only.
 */
@Composable
fun StaffRecordsScreen(session: AuthSession, account: AccountInfo, section: RecordsSection, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val scheme = MaterialTheme.colorScheme
    val role = account.role
    val isAdmin = role == Role.ADMIN
    val teacherSubject = account.subjectId
    val upbringing = role == Role.DEPUTY && account.deputyKind == "upbringing"
    // Education deputy has full grade access, like the admin (user decision). Points are unchanged.
    val educationDeputy = role == Role.DEPUTY && account.deputyKind == "education"
    val canWrite = if (section == RecordsSection.GRADES) (isAdmin || role == Role.TEACHER || educationDeputy) else (isAdmin || role == Role.TEACHER || upbringing)
    val allowed: List<String> = when {
        isAdmin || upbringing || (educationDeputy && section == RecordsSection.GRADES) -> Subjects.all().map { it.first }
        role == Role.TEACHER && teacherSubject != null -> listOf(teacherSubject)
        else -> emptyList()
    }

    var students by remember { mutableStateOf<List<StaffStudent>?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var code by remember { mutableStateOf<String?>(null) }
    var studentId by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadStaffStudents(session) } }
            r.onSuccess { students = it }.onFailure { loadError = true }
        }
    }

    fun message(text: String) {
        scope.launch { snackbar.showSnackbar(text) }
    }

    val title = if (section == RecordsSection.GRADES) tr("نمره‌دهی", "Grading") else tr("امتیازدهی", "Points")
    val s = students
    val chosenClass = code
    val chosenStudent = s?.firstOrNull { it.id == studentId }

    Scaffold(snackbarHost = { SnackbarHost(snackbar) }) { padding ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            StaffHeader(title = chosenStudent?.fullName ?: title, subtitle = if (chosenStudent != null) title else if (isAdmin) tr("همهٔ دانش‌آموزان", "All students") else tr("درس من", "My lesson"), onBack = {
                    when {
                        chosenStudent != null -> studentId = null
                        chosenClass != null -> code = null
                        else -> onBack()
                    }
                })

            when {
                loadError -> Text(tr("اطلاعات بارگذاری نشد.", "Data failed to load."), color = scheme.error)
                s == null -> Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
                chosenStudent != null -> {
                    if (section == RecordsSection.GRADES) {
                        GradesPanel(session, chosenStudent.id, canWrite, allowed, ::message)
                    } else {
                        PointsPanel(session, chosenStudent.id, canWrite, allowed, isAdmin, ::message)
                    }
                }
                chosenClass == null -> ClassPicker(s) { code = it }
                else -> {
                    val inClass = s.filter { (it.className ?: NO_CLASS) == chosenClass }
                    if (inClass.isEmpty()) Text(tr("دانش‌آموزی در این کلاس نیست.", "No student is in this class."), color = scheme.onSurfaceVariant)
                    inClass.forEach { st ->
                        Card(
                            colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            TextButton(onClick = { studentId = st.id }, modifier = Modifier.fillMaxWidth()) {
                                Text(st.fullName)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SubTabs(value: Boolean, onChange: (Boolean) -> Unit, entryLabel: String, listLabel: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        FilterChip(selected = value, onClick = { onChange(true) }, label = { Text(entryLabel) })
        FilterChip(selected = !value, onClick = { onChange(false) }, label = { Text(listLabel) })
    }
}

@Composable
private fun GradesPanel(
    session: AuthSession,
    studentId: String,
    canWrite: Boolean,
    allowed: List<String>,
    onMessage: (String) -> Unit,
) {
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var rows by remember { mutableStateOf<List<GradeRow>?>(null) }
    var error by remember { mutableStateOf(false) }
    var entry by remember { mutableStateOf(true) }
    var kind by remember { mutableStateOf<String?>(null) }
    var subject by remember { mutableStateOf(allowed.firstOrNull() ?: "") }
    var score by remember { mutableStateOf("") }
    var max by remember { mutableStateOf("20") }
    var title by remember { mutableStateOf("") }
    var givenOn by remember { mutableStateOf(LocalDate.now()) }

    fun reload() {
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadGradesOf(session, studentId) } }
            r.onSuccess { rows = it; error = false }.onFailure { error = true }
        }
    }
    LaunchedEffect(studentId) { reload() }

    fun add() {
        val k = kind ?: return onMessage(tr("نوع نمره را انتخاب کنید.", "Choose the grade type."))
        val sc = score.enDigits().toDoubleOrNull()
        val mx = max.enDigits().toDoubleOrNull()
        if (sc == null || mx == null || mx <= 0 || sc < 0 || sc > mx) return onMessage(tr("نمره یا سقف نمره درست نیست.", "The grade or maximum grade is not valid."))
        scope.launch {
            val r = withContext(Dispatchers.IO) {
                runCatching {
                    SupabaseApi.saveGradeRow(session, null, studentId, GradeInput(subject, sc, mx, title, k, givenOn.toString()))
                }
            }
            if (r.isSuccess) {
                score = ""
                title = ""
                onMessage(tr("نمره ثبت شد", "Grade saved"))
                reload()
            } else {
                onMessage(r.exceptionOrNull()?.message ?: tr("ثبت انجام نشد.", "Save failed."))
            }
        }
    }

    if (error) Text(tr("نمره‌ها بارگذاری نشد.", "Grades failed to load."), color = scheme.error)
    if (canWrite) SubTabs(entry, { entry = it }, tr("ثبت نمره", "Add grade"), tr("نمره‌های ثبت‌شده", "Recorded grades")) else Text(tr("فقط مشاهده", "View only"), style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)
    val list = rows
    if (list == null && !error) Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)

    if (!canWrite || !entry) {
        if (list != null && list.isEmpty()) Text(tr("هنوز نمره‌ای ثبت نشده.", "No grades have been added yet."), color = scheme.onSurfaceVariant)
        list?.forEachIndexed { staggerIdx, row -> Box(Modifier.staggeredEnter(staggerIdx)) {
            GradeItem(session, studentId, row, canWrite, allowed, onMessage, ::reload)
        } }
        return
    }

    Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainer), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            KindPicker(kind) { kind = it }
            SubjectChips(allowed, subject, allowSchool = false) { subject = it }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = score, onValueChange = { score = it }, label = { Text(tr("نمره", "Grade")) }, singleLine = true, modifier = Modifier.weight(1f))
                Text(tr("از", "From"))
                OutlinedTextField(value = max, onValueChange = { max = it }, label = { Text(tr("سقف", "Maximum")) }, singleLine = true, modifier = Modifier.weight(1f))
            }
            OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text(tr("عنوان (اختیاری)", "Title (optional)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            DatePickerField(label = tr("تاریخ", "Date"), value = givenOn, onChange = { givenOn = it })
            Button(onClick = { add() }) { Text(tr("افزودن", "Add")) }
        }
    }
    Text(tr("نمره‌های ثبت‌شده", "Recorded grades"), style = MaterialTheme.typography.titleSmall)
    if (list != null && list.isEmpty()) Text(tr("هنوز نمره‌ای ثبت نشده.", "No grades have been added yet."), color = scheme.onSurfaceVariant)
    list?.forEachIndexed { staggerIdx, row -> Box(Modifier.staggeredEnter(staggerIdx)) { GradeItem(session, studentId, row, canWrite, allowed, onMessage, ::reload) } }
}

@Composable
private fun KindPicker(value: String?, onChange: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(tr("نوع نمره", "Grade type"), style = MaterialTheme.typography.labelLarge)
        GRADE_KIND_GROUPS.forEach { (group, keys) ->
            Text(group, style = MaterialTheme.typography.labelMedium)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                keys.forEach { key ->
                    FilterChip(selected = value == key, onClick = { onChange(key) }, label = { Text(GradeKinds.label(key) ?: key) })
                }
            }
        }
    }
}

@Composable
private fun SubjectChips(allowed: List<String>, value: String, allowSchool: Boolean, onChange: (String) -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
        if (allowSchool) FilterChip(selected = value == SCHOOL, onClick = { onChange(SCHOOL) }, label = { Text(tr("مدرسه (بدون درس)", "School (no subject)")) })
        allowed.forEach { id ->
            FilterChip(selected = value == id, onClick = { onChange(id) }, label = { Text(Subjects.name(id)) })
        }
    }
}

@Composable
private fun GradeItem(
    session: AuthSession,
    studentId: String,
    row: GradeRow,
    canWrite: Boolean,
    allowed: List<String>,
    onMessage: (String) -> Unit,
    onChanged: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var editing by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    var kind by remember(row.id) { mutableStateOf(row.kind) }
    var subject by remember(row.id) { mutableStateOf(row.subjectId) }
    var score by remember(row.id) { mutableStateOf(numText(row.score).fa()) }
    var max by remember(row.id) { mutableStateOf(numText(row.max).fa()) }
    var title by remember(row.id) { mutableStateOf(row.title.orEmpty()) }
    var givenOn by remember(row.id) { mutableStateOf(row.givenOn) }

    Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                "${Subjects.name(row.subjectId)} • ${GradeKinds.label(row.kind) ?: tr("بدون نوع", "No type")}${if (row.title.isNullOrBlank()) "" else " • ${row.title}"}",
                style = MaterialTheme.typography.bodyMedium,
            )
            Text("${numText(row.score).fa()} / ${numText(row.max).fa()} • ${Jalali.full(row.givenOn)}", style = MaterialTheme.typography.bodySmall, color = scheme.onSurfaceVariant)
            if (!editing) {
                val clipboard = LocalClipboardManager.current
                Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth()) {
                    TextButton(onClick = {
                        clipboard.setText(AnnotatedString(tr("${numText(row.score).fa()} از ${numText(row.max).fa()}", "${numText(row.score)} out of ${numText(row.max)}")))
                        onMessage(tr("نمره کپی شد", "Grade copied"))
                    }) { Text(tr("کپی نمره", "Copy grade")) }
                    if (canWrite) {
                        TextButton(onClick = { editing = true }) { Text(tr("ویرایش", "Edit")) }
                        TextButton(onClick = { confirmDelete = true }) { Text(tr("حذف", "Delete"), color = scheme.error) }
                    }
                }
            }
            if (canWrite && editing) {
                KindPicker(kind) { kind = it }
                SubjectChips(allowed, subject, allowSchool = false) { subject = it }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = score, onValueChange = { score = it }, label = { Text(tr("نمره", "Grade")) }, singleLine = true, modifier = Modifier.weight(1f))
                    Text(tr("از", "From"))
                    OutlinedTextField(value = max, onValueChange = { max = it }, label = { Text(tr("سقف", "Maximum")) }, singleLine = true, modifier = Modifier.weight(1f))
                }
                OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text(tr("عنوان (اختیاری)", "Title (optional)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                DatePickerField(label = tr("تاریخ", "Date"), value = givenOn, onChange = { givenOn = it })
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = {
                        val k = kind ?: return@Button onMessage(tr("نوع نمره را انتخاب کنید.", "Choose the grade type."))
                        val sc = score.enDigits().toDoubleOrNull()
                        val mx = max.enDigits().toDoubleOrNull()
                        if (sc == null || mx == null || mx <= 0 || sc < 0 || sc > mx) return@Button onMessage(tr("نمره یا سقف نمره درست نیست.", "The grade or maximum grade is not valid."))
                        scope.launch {
                            val r = withContext(Dispatchers.IO) {
                                runCatching { SupabaseApi.saveGradeRow(session, row.id, studentId, GradeInput(subject, sc, mx, title, k, givenOn.toString())) }
                            }
                            if (r.isSuccess) {
                                editing = false
                                onMessage(tr("نمره اصلاح شد", "Grade updated"))
                                onChanged()
                            } else {
                                onMessage(r.exceptionOrNull()?.message ?: tr("ذخیره انجام نشد.", "Save failed."))
                            }
                        }
                    }) { Text(tr("ذخیره", "Save")) }
                    TextButton(onClick = { editing = false }) { Text(tr("انصراف", "Cancel")) }
                }
            }
        }
    }

    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text(tr("حذف نمره", "Delete grade")) },
            text = { Text(tr("این نمره حذف شود؟", "Delete this grade?")) },
            confirmButton = {
                TextButton(onClick = {
                    confirmDelete = false
                    scope.launch {
                        val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.deleteGradeRow(session, row.id) } }
                        onMessage(if (r.isSuccess) tr("نمره حذف شد", "Grade deleted") else tr("حذف انجام نشد.", "Deletion failed."))
                        if (r.isSuccess) onChanged()
                    }
                }) { Text(tr("حذف", "Delete"), color = scheme.error) }
            },
            dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text(tr("انصراف", "Cancel")) } },
        )
    }
}

@Composable
private fun PointsPanel(
    session: AuthSession,
    studentId: String,
    canWrite: Boolean,
    allowed: List<String>,
    isAdmin: Boolean,
    onMessage: (String) -> Unit,
) {
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var rows by remember { mutableStateOf<List<PointRow>?>(null) }
    var error by remember { mutableStateOf(false) }
    var entry by remember { mutableStateOf(true) }
    var delta by remember { mutableStateOf("") }
    var reason by remember { mutableStateOf("") }
    var subject by remember { mutableStateOf(if (isAdmin) SCHOOL else allowed.firstOrNull() ?: "") }
    var givenOn by remember { mutableStateOf(LocalDate.now()) }

    fun reload() {
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadPointsOf(session, studentId) } }
            r.onSuccess { rows = it; error = false }.onFailure { error = true }
        }
    }
    LaunchedEffect(studentId) { reload() }

    fun add() {
        val d = delta.enDigits().toIntOrNull()
        if (d == null || d == 0 || reason.isBlank()) return onMessage(tr("امتیاز (عدد غیرصفر) و دلیل را وارد کنید.", "Enter the points (non-zero number) and a reason."))
        scope.launch {
            val r = withContext(Dispatchers.IO) {
                runCatching {
                    SupabaseApi.savePointRow(session, null, studentId, d, reason, subject.ifEmpty { null }, givenOn.toString())
                }
            }
            if (r.isSuccess) {
                delta = ""
                reason = ""
                onMessage(tr("امتیاز ثبت شد", "Points saved"))
                reload()
            } else {
                onMessage(r.exceptionOrNull()?.message ?: tr("ثبت انجام نشد.", "Save failed."))
            }
        }
    }

    if (error) Text(tr("امتیازها بارگذاری نشد.", "Points failed to load."), color = scheme.error)
    if (canWrite) SubTabs(entry, { entry = it }, tr("ثبت امتیاز", "Add points"), tr("امتیازهای ثبت‌شده", "Recorded points")) else Text(tr("فقط مشاهده", "View only"), style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)

    if (canWrite && entry) {
        Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainer), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                SubjectChips(allowed, subject, allowSchool = isAdmin) { subject = it }
                OutlinedTextField(value = delta, onValueChange = { delta = it }, label = { Text(tr("مقدار امتیاز (مثلاً ۲ یا -۱)", "Points value (e.g. 2 or -1)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = reason, onValueChange = { reason = it }, label = { Text(tr("دلیل", "Reason")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                DatePickerField(label = tr("تاریخ", "Date"), value = givenOn, onChange = { givenOn = it })
                Button(onClick = { add() }) { Text(tr("افزودن", "Add")) }
            }
        }
    }

    val list = rows
    if (list == null && !error) Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
    if (!(canWrite && entry)) {
        if (list != null && list.isEmpty()) Text(tr("هنوز امتیازی ثبت نشده.", "No points have been recorded yet."), color = scheme.onSurfaceVariant)
        list?.forEachIndexed { staggerIdx, row -> Box(Modifier.staggeredEnter(staggerIdx)) { PointItem(session, row, canWrite, onMessage, ::reload) } }
    }
}

@Composable
private fun PointItem(
    session: AuthSession,
    row: PointRow,
    canWrite: Boolean,
    onMessage: (String) -> Unit,
    onChanged: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var confirmDelete by remember { mutableStateOf(false) }
    Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            val subjectText = row.subjectId?.let { Subjects.name(it) } ?: tr("مدرسه (بدون درس)", "School (no subject)")
            Text("$subjectText • ${row.reason}", style = MaterialTheme.typography.bodyMedium)
            Text(
                "${if (row.delta > 0) "+" else ""}${row.delta.toString().fa()} • ${Jalali.full(row.givenOn)}",
                style = MaterialTheme.typography.bodySmall,
                color = if (row.delta < 0) scheme.error else scheme.onSurfaceVariant,
            )
            val clipboard = LocalClipboardManager.current
            Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth()) {
                TextButton(onClick = {
                    clipboard.setText(AnnotatedString(row.reason))
                    onMessage(tr("دلیل امتیاز کپی شد", "Reason copied"))
                }) { Text(tr("کپی دلیل امتیاز", "Copy reason")) }
                if (canWrite) TextButton(onClick = { confirmDelete = true }) { Text(tr("حذف", "Delete"), color = scheme.error) }
            }
        }
    }
    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text(tr("حذف امتیاز", "Delete points")) },
            text = { Text(tr("این امتیاز حذف شود؟", "Delete these points?")) },
            confirmButton = {
                TextButton(onClick = {
                    confirmDelete = false
                    scope.launch {
                        val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.deletePointRow(session, row.id) } }
                        onMessage(if (r.isSuccess) tr("امتیاز حذف شد", "Points deleted") else tr("حذف انجام نشد.", "Deletion failed."))
                        if (r.isSuccess) onChanged()
                    }
                }) { Text(tr("حذف", "Delete"), color = scheme.error) }
            },
            dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text(tr("انصراف", "Cancel")) } },
        )
    }
}
