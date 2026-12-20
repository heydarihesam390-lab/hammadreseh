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
import androidx.compose.foundation.text.KeyboardOptions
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
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AccountInfo
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.CreatedStudent
import ir.hammadreseh.nativeapp.Jalali
import ir.hammadreseh.nativeapp.Role
import ir.hammadreseh.nativeapp.StaffStudent
import ir.hammadreseh.nativeapp.StaffStudentChange
import ir.hammadreseh.nativeapp.StaffStudentDetail
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.fa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.ZoneId

/** Labels for the fields and the change history (web `FIELD_LABELS`). */
private val FIELD_LABELS get() = mapOf(
    "birth_date" to tr("تاریخ تولد", "Date of birth"), "gender" to tr("جنسیت", "Gender"), "home_address" to tr("آدرس منزل", "Home address"),
    "home_phone" to tr("تلفن ثابت منزل", "Home phone"), "student_phone" to tr("تلفن دانش‌آموز", "Student phone"),
    "father_name" to tr("نام پدر", "Father's name"), "father_national_code" to tr("کد ملی پدر", "Father's national ID"), "father_job" to tr("شغل پدر", "Father's job"),
    "father_mobile" to tr("تلفن همراه پدر", "Father's mobile"), "father_work_phone" to tr("تلفن محل کار پدر", "Father's work phone"),
    "mother_name" to tr("نام مادر", "Mother's name"), "mother_national_code" to tr("کد ملی مادر", "Mother's national ID"), "mother_job" to tr("شغل مادر", "Mother's job"),
    "mother_mobile" to tr("تلفن همراه مادر", "Mother's mobile"), "mother_work_phone" to tr("تلفن محل کار مادر", "Mother's work phone"),
    "insurance" to tr("بیمه", "Insurance"), "chronic_condition" to tr("بیماری خاص", "Chronic illness"), "staff_note" to tr("یادداشت", "Note"),
    "national_code" to tr("کد ملی", "National ID"), "grade" to tr("پایه", "Grade"), "class_name" to tr("کلاس", "Class"),
)

private val PHONE_KEYS = setOf("home_phone", "student_phone", "father_mobile", "father_work_phone", "mother_mobile", "mother_work_phone")

private fun describeChange(c: StaffStudentChange): String {
    if (c.action == "insert") return tr("ثبت اولیه", "Initial entry")
    val names = c.changedFields.map { FIELD_LABELS[it] ?: it }
    return if (names.isEmpty()) tr("ویرایش", "Edit") else tr("ویرایش: ${names.joinToString(tr("، ", ", "))}", "Edit: ${names.joinToString(tr("، ", ", "))}")
}

/** Student list, profile and add form for the admin and the deputies (web `StaffStudentsPage.tsx`). */
@Composable
fun StaffStudentsScreen(session: AuthSession, account: AccountInfo, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val scheme = MaterialTheme.colorScheme
    val allowed = account.role == Role.ADMIN || (account.role == Role.DEPUTY && account.deputyKind != null)

    var students by remember { mutableStateOf<List<StaffStudent>?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var code by remember { mutableStateOf<String?>(null) }
    var selectedId by remember { mutableStateOf<String?>(null) }
    var adding by remember { mutableStateOf(false) }
    var created by remember { mutableStateOf<CreatedStudent?>(null) }
    var reloadKey by remember { mutableStateOf(0) }

    LaunchedEffect(allowed, reloadKey) {
        if (!allowed) return@LaunchedEffect
        val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadStaffStudents(session) } }
        r.onSuccess { students = it; loadError = false }.onFailure { loadError = true }
    }

    fun message(text: String) {
        scope.launch { snackbar.showSnackbar(text) }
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
            if (!allowed) {
                Text(tr("این بخش فقط برای مدیر و معاونان است.", "This section is only for the principal and deputies."), style = MaterialTheme.typography.bodyLarge)
                return@Column
            }

            val sid = selectedId
            val chosenClass = code
            val s = students
            val title = if (adding) tr("افزودن دانش‌آموز", "Add student") else if (sid != null) tr("مشخصات کامل", "Full details") else tr("مشخصات دانش‌آموزان", "Student profiles")
            StaffHeader(title = title, subtitle = "", onBack = {
                    when {
                        adding -> adding = false
                        sid != null -> selectedId = null
                        chosenClass != null -> code = null
                        else -> onBack()
                    }
                })

            when {
                adding -> AddStudentForm(
                    session = session,
                    onMessage = { message(it) },
                    onCreated = { c ->
                        adding = false
                        created = c
                        reloadKey++
                    },
                )
                sid != null -> StudentProfile(
                    session = session,
                    studentId = sid,
                    onMessage = { message(it) },
                    onChanged = { reloadKey++ },
                )
                loadError -> Text(tr("اطلاعات بارگذاری نشد.", "Data failed to load."), color = scheme.error)
                s == null -> Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
                chosenClass == null -> {
                    Button(onClick = { adding = true }) { Text(tr("افزودن دانش‌آموز", "Add student")) }
                    ClassPicker(s) { code = it }
                }
                else -> {
                    val inClass = s.filter { (it.className ?: NO_CLASS) == chosenClass }
                    Text(if (chosenClass == NO_CLASS) tr("بدون کلاس", "No class") else classLabel(chosenClass), style = MaterialTheme.typography.titleMedium)
                    if (inClass.isEmpty()) Text(tr("در این کلاس هنوز دانش‌آموزی ثبت نشده است.", "No students are registered in this class yet."), color = scheme.onSurfaceVariant)
                    inClass.forEachIndexed { staggerIdx, st -> Box(Modifier.staggeredEnter(staggerIdx)) {
                        Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
                            TextButton(onClick = { selectedId = st.id }, modifier = Modifier.fillMaxWidth()) { Text(st.fullName) }
                        }
                    } }
                }
            }
        }
    }

    created?.let { c ->
        AlertDialog(
            onDismissRequest = { created = null },
            title = { Text(tr("دانش‌آموز ثبت شد", "Student added")) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(tr("نام کاربری: ${c.username}", "Username: ${c.username}"))
                    Text(tr("رمز موقت: ${c.temporaryPassword}", "Temporary password: ${c.temporaryPassword}"))
                    Text(tr("این رمز فقط همین یک بار نمایش داده می‌شود.", "This password is shown only once."), color = scheme.error, style = MaterialTheme.typography.bodySmall)
                }
            },
            confirmButton = { TextButton(onClick = { created = null }) { Text(tr("باشد", "OK")) } },
        )
    }
}

@Composable
private fun StudentProfile(
    session: AuthSession,
    studentId: String,
    onMessage: (String) -> Unit,
    onChanged: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var detail by remember { mutableStateOf<StaffStudentDetail?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf(false) }
    var values by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var more by remember { mutableStateOf(false) }
    var reload by remember { mutableStateOf(0) }

    LaunchedEffect(studentId, reload) {
        val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadStudentDetail(session, studentId) } }
        r.onSuccess {
            detail = it
            values = buildMap {
                put("national_code", it.nationalCode.orEmpty())
                put("grade", it.grade.orEmpty())
                put("class_name", it.className.orEmpty())
                putAll(it.contacts)
            }
            loadError = false
        }.onFailure { loadError = true }
    }

    val d = detail
    when {
        loadError -> Row(verticalAlignment = Alignment.CenterVertically) {
            Text(tr("مشخصات دانش‌آموز بارگذاری نشد.", "Student profile failed to load."), color = scheme.error)
            TextButton(onClick = { loadError = false; reload++ }) { Text(tr("دوباره", "Again")) }
        }
        d == null -> Text(tr("در حال بارگذاری مشخصات…", "Loading profile…"), color = scheme.onSurfaceVariant)
        editing -> {
            Text(tr("${d.fullName} • فیلدهای ستاره‌دار الزامی‌اند.", "${d.fullName} • Starred fields are required."), style = MaterialTheme.typography.bodySmall, color = scheme.onSurfaceVariant)
            StudentFieldsForm(EDIT_SECTIONS, values, enabled = !busy) { k, v -> values = values + (k to v) }
            error?.let { Text(it, color = scheme.error) }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TextButton(enabled = !busy, onClick = {
                    editing = false
                    error = null
                    values = buildMap {
                        put("national_code", d.nationalCode.orEmpty())
                        put("grade", d.grade.orEmpty())
                        put("class_name", d.className.orEmpty())
                        putAll(d.contacts)
                    }
                }) { Text(tr("انصراف", "Cancel")) }
                Button(enabled = !busy, onClick = {
                    val problem = validateStudent(values, EDIT_SECTIONS)
                    if (problem != null) {
                        error = problem
                        return@Button
                    }
                    error = null
                    busy = true
                    val clean = payloadOf(values)
                    scope.launch {
                        val res = withContext(Dispatchers.IO) {
                            runCatching {
                                val nc = clean["national_code"].orEmpty()
                                if (nc.isNotEmpty() && nc != d.nationalCode) SupabaseApi.saveNationalCode(session, studentId, nc)
                                val grade = clean["grade"]
                                val cls = clean["class_name"]
                                if (grade != d.grade || cls != d.className) SupabaseApi.saveGradeAndClass(session, studentId, grade, cls)
                                SupabaseApi.saveContacts(session, studentId, d.contacts.keys.associateWith { clean[it].orEmpty() })
                            }
                        }
                        busy = false
                        if (res.isSuccess) {
                            editing = false
                            onMessage(tr("اطلاعات ذخیره شد.", "Information saved."))
                            reload++
                            onChanged()
                        } else {
                            error = res.exceptionOrNull()?.message ?: tr("ذخیرهٔ اطلاعات انجام نشد.", "Information save failed.")
                        }
                    }
                }) { Text(if (busy) tr("در حال ذخیره…", "Saving…") else tr("ذخیره", "Save")) }
            }
        }
        else -> StudentView(d, onEdit = { editing = true; error = null }, more = more, onToggleMore = { more = !more })
    }
}

@Composable
private fun StudentView(d: StaffStudentDetail, onEdit: () -> Unit, more: Boolean, onToggleMore: () -> Unit) {
    val scheme = MaterialTheme.colorScheme
    Card(colors = CardDefaults.cardColors(containerColor = scheme.primaryContainer), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(d.fullName, style = MaterialTheme.typography.titleLarge, color = scheme.onPrimaryContainer)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                d.grade?.let { Text(it, color = scheme.onPrimaryContainer) }
                d.className?.let { Text(classLabel(it), color = scheme.onPrimaryContainer) }
            }
            Text(tr("کد ملی: ${d.nationalCode?.fa() ?: tr("ثبت نشده", "not recorded")}", "National ID: ${d.nationalCode?.fa() ?: tr("ثبت نشده", "not recorded")}"), color = scheme.onPrimaryContainer, style = MaterialTheme.typography.bodySmall)
            Button(onClick = onEdit) { Text(tr("ویرایش", "Edit")) }
        }
    }

    @Composable
    fun row(label: String, key: String) {
        val raw = d.contacts[key].orEmpty()
        val value = if (key == "gender") genderLabel(raw) else raw
        Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Text(label, style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)
                Text(
                    value.ifEmpty { "—" }.let { if (value.isEmpty()) it else it.fa() },
                    style = MaterialTheme.typography.bodyLarge,
                )
            }
        }
    }

    Text(tr("دانش‌آموز و تماس", "Student and contact"), style = MaterialTheme.typography.titleMedium)
    row(tr("تاریخ تولد", "Date of birth"), "birth_date")
    row(tr("جنسیت", "Gender"), "gender")
    row(tr("آدرس منزل", "Home address"), "home_address")
    row(tr("تلفن ثابت منزل", "Home phone"), "home_phone")
    row(tr("تلفن دانش‌آموز", "Student phone"), "student_phone")

    Text(tr("پدر", "Father"), style = MaterialTheme.typography.titleMedium)
    row(tr("نام پدر", "Father's name"), "father_name")
    row(tr("کد ملی پدر", "Father's national ID"), "father_national_code")
    row(tr("شغل پدر", "Father's job"), "father_job")
    row(tr("تلفن همراه پدر", "Father's mobile"), "father_mobile")
    row(tr("تلفن محل کار پدر", "Father's work phone"), "father_work_phone")

    Text(tr("مادر", "Mother"), style = MaterialTheme.typography.titleMedium)
    row(tr("نام مادر", "Mother's name"), "mother_name")
    row(tr("کد ملی مادر", "Mother's national ID"), "mother_national_code")
    row(tr("شغل مادر", "Mother's job"), "mother_job")
    row(tr("تلفن همراه مادر", "Mother's mobile"), "mother_mobile")
    row(tr("تلفن محل کار مادر", "Mother's work phone"), "mother_work_phone")

    OutlinedButton(onClick = onToggleMore) { Text(if (more) tr("بستن اطلاعات بیشتر", "Hide details") else tr("اطلاعات بیشتر", "More details")) }
    if (more) {
        row(tr("بیمه", "Insurance"), "insurance")
        row(tr("بیماری خاص", "Chronic illness"), "chronic_condition")
    }

    Text(tr("یادداشت کادر", "Staff note"), style = MaterialTheme.typography.titleMedium)
    row(tr("یادداشت", "Note"), "staff_note")

    Text(tr("تاریخچهٔ ویرایش", "Edit history"), style = MaterialTheme.typography.titleMedium)
    if (d.changes.isEmpty()) Text(tr("هنوز تغییری ثبت نشده است.", "No changes recorded yet."), color = scheme.onSurfaceVariant)
    d.changes.forEach { c ->
        val local = c.changedAt.atZoneSameInstant(ZoneId.systemDefault())
        Column {
            Text(describeChange(c), style = MaterialTheme.typography.bodyMedium)
            Text(
                "${Jalali.full(local.toLocalDate())} • ${"%02d:%02d".format(local.hour, local.minute)}".fa(),
                style = MaterialTheme.typography.bodySmall,
                color = scheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun AddStudentForm(session: AuthSession, onMessage: (String) -> Unit, onCreated: (CreatedStudent) -> Unit) {
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var values by remember { mutableStateOf(ADD_SECTIONS.flatMap { s -> s.fields.map { it.key to "" } }.toMap()) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    StudentFieldsForm(ADD_SECTIONS, values, enabled = !busy) { k, v -> values = values + (k to v) }
    error?.let { Text(it, color = scheme.error) }
    Button(enabled = !busy, onClick = {
        val problem = validateStudent(values, ADD_SECTIONS)
        if (problem != null) {
            error = problem
            return@Button
        }
        error = null
        busy = true
        val payload = payloadOf(values)
        scope.launch {
            val res = withContext(Dispatchers.IO) { runCatching { SupabaseApi.createStudent(session, payload) } }
            busy = false
            res.onSuccess { onCreated(it) }.onFailure { error = it.message ?: tr("ثبت دانش‌آموز انجام نشد.", "Student save failed.") }
        }
    }) { Text(if (busy) tr("در حال ثبت…", "Submitting…") else tr("ثبت دانش‌آموز", "Add student")) }
}

/** Renders form sections; the values map is owned by the caller. */
@Composable
private fun StudentFieldsForm(sections: List<StudentSection>, values: Map<String, String>, enabled: Boolean, onChange: (String, String) -> Unit) {
    val scheme = MaterialTheme.colorScheme
    sections.forEach { section ->
        Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainer), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(section.title, style = MaterialTheme.typography.titleMedium)
                section.fields.forEach { f ->
                    StudentFieldInput(f, values[f.key].orEmpty(), enabled) { onChange(f.key, it) }
                }
            }
        }
    }
}

@Composable
private fun StudentFieldInput(f: StudentField, value: String, enabled: Boolean, onChange: (String) -> Unit) {
    val label = if (f.required) "${f.label} *" else f.label
    when (f.kind) {
        "gender" -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("boy" to tr("پسر", "Boy"), "girl" to tr("دختر", "Girl")).forEach { (key, text) ->
                FilterChip(selected = value == key, enabled = enabled, onClick = { onChange(if (value == key) "" else key) }, label = { Text(text) })
            }
        }
        "grade" -> Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(label, style = MaterialTheme.typography.labelLarge)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                STUDENT_GRADES.forEach { g ->
                    FilterChip(selected = value == g, enabled = enabled, onClick = { onChange(if (value == g) "" else g) }, label = { Text(g) })
                }
            }
        }
        "class" -> Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(label, style = MaterialTheme.typography.labelLarge)
            CLASS_GROUPS.forEach { (grade, codes) ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                    codes.forEach { code ->
                        FilterChip(selected = value == code, enabled = enabled, onClick = { onChange(if (value == code) "" else code) }, label = { Text(classLabel(code)) })
                    }
                }
            }
        }
        "textarea" -> OutlinedTextField(
            value = value,
            onValueChange = { onChange(f.maxLength?.let { m -> it.take(m) } ?: it) },
            label = { Text(label) },
            enabled = enabled,
            minLines = 3,
            modifier = Modifier.fillMaxWidth(),
        )
        else -> OutlinedTextField(
            value = value,
            onValueChange = { onChange(f.maxLength?.let { m -> it.take(m) } ?: it) },
            label = { Text(label) },
            placeholder = if (f.kind == "date") ({ Text("YYYY-MM-DD") }) else null,
            enabled = enabled,
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = if (f.kind == "tel" || f.digits != null) KeyboardType.Phone else KeyboardType.Text),
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

/** Web `GENDER_LABEL`: the database stores boy and girl; people see پسر and دختر. */
private fun genderLabel(v: String): String = when (v) {
    "boy" -> tr("پسر", "Boy")
    "girl" -> tr("دختر", "Girl")
    else -> v
}
