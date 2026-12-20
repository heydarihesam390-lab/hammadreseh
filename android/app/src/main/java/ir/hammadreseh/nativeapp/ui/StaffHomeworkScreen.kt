package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import ir.hammadreseh.nativeapp.enDigits
import ir.hammadreseh.nativeapp.Jalali

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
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
import androidx.compose.material3.rememberDatePickerState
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AccountInfo
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.Homework
import ir.hammadreseh.nativeapp.Role
import ir.hammadreseh.nativeapp.StaffHomeworkInput
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.fa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZoneOffset

private val PRIORITIES get() = listOf("high" to tr("مهم", "Important"), "medium" to tr("معمولی", "Normal"), "low" to tr("کم‌اهمیت", "Low priority"))

private fun priorityLabel(p: String): String = PRIORITIES.firstOrNull { it.first == p }?.second ?: p

/** Due time as a Jalali date and clock, e.g. "۱۸ مهر ۱۴۰۵ • ۲۳:۵۹". */
private fun dueText(h: Homework): String {
    val d = h.dueAt.atZoneSameInstant(ZoneId.systemDefault())
    return "${Jalali.full(d.toLocalDate())} • ${"%02d:%02d".format(d.hour, d.minute)}".fa()
}

/**
 * Homework editor for staff, matching web `AdminHomework.tsx`.
 * Admin: every subject. Upbringing deputy: every subject. Teacher: their own subject only.
 * The database rules enforce the same limits.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StaffHomeworkScreen(session: AuthSession, account: AccountInfo, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val isAdmin = account.role == Role.ADMIN
    val allowed: List<String> = remember(account) {
        when {
            isAdmin || account.deputyKind == "upbringing" -> Subjects.all().map { it.first }
            account.role == Role.TEACHER && account.subjectId != null -> listOf(account.subjectId)
            else -> emptyList()
        }
    }

    var rows by remember { mutableStateOf<List<Homework>?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var editingId by remember { mutableStateOf<String?>(null) }
    var subjectId by remember { mutableStateOf(allowed.firstOrNull() ?: "") }
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var stepsText by remember { mutableStateOf("") }
    var dueDate by remember { mutableStateOf(LocalDate.now().plusDays(1)) }
    var dueTime by remember { mutableStateOf(tr("۲۳:۵۹", "23:59")) }
    var priority by remember { mutableStateOf("medium") }
    var busy by remember { mutableStateOf(false) }
    var subjectMenu by remember { mutableStateOf(false) }
    var showDatePicker by remember { mutableStateOf(false) }
    var pendingDelete by remember { mutableStateOf<Homework?>(null) }

    fun reload() {
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadHomework(session) } }
            r.onSuccess {
                rows = it.sortedByDescending { h -> h.dueAt }
                loadError = false
            }.onFailure { loadError = true }
        }
    }

    fun reset() {
        editingId = null
        subjectId = allowed.firstOrNull() ?: ""
        title = ""
        description = ""
        stepsText = ""
        dueDate = LocalDate.now().plusDays(1)
        dueTime = tr("۲۳:۵۹", "23:59")
        priority = "medium"
    }

    fun startEdit(h: Homework) {
        val local = h.dueAt.atZoneSameInstant(ZoneId.systemDefault())
        editingId = h.id
        subjectId = h.subjectId
        title = h.title
        description = h.description
        stepsText = h.steps.joinToString("\n")
        dueDate = local.toLocalDate()
        dueTime = "%02d:%02d".format(local.hour, local.minute).fa()
        priority = h.priority
    }

    fun show(message: String) {
        scope.launch { snackbar.showSnackbar(message) }
    }

    fun save() {
        if (subjectId.isBlank() || title.isBlank()) return show(tr("درس، عنوان و تاریخ تحویل را وارد کنید.", "Enter the subject, title and due date."))
        val timeText = dueTime.enDigits().ifBlank { "23:59" }
        if (runCatching { LocalTime.parse(timeText) }.isFailure) return show(tr("ساعت تحویل درست نیست.", "The due time is not valid."))
        val input = StaffHomeworkInput(
            subjectId = subjectId,
            title = title,
            description = description,
            priority = priority,
            steps = stepsText.split("\n").map { it.trim() }.filter { it.isNotEmpty() },
            dueDate = dueDate.toString(),
            dueTime = timeText,
        )
        val target = editingId
        busy = true
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.saveStaffHomework(session, target, input) } }
            busy = false
            if (r.isSuccess) {
                show(if (target != null) tr("تکلیف ویرایش شد", "Homework updated") else tr("تکلیف ثبت شد", "Homework added"))
                reset()
                reload()
            } else {
                show(r.exceptionOrNull()?.message ?: tr("ذخیره انجام نشد.", "Save failed."))
            }
        }
    }

    fun deleteNow(h: Homework) {
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.deleteStaffHomework(session, h.id) } }
            if (r.isSuccess) {
                if (editingId == h.id) reset()
                show(tr("تکلیف حذف شد", "Homework deleted"))
                reload()
            } else {
                show(r.exceptionOrNull()?.message ?: tr("حذف انجام نشد.", "Deletion failed."))
            }
        }
    }

    LaunchedEffect(Unit) { reload() }

    if (allowed.isEmpty()) {
        Column(Modifier.fillMaxWidth().padding(24.dp)) {
            Text(tr("این بخش فقط برای مدیر و معلمان است.", "This section is only for the principal and teachers."), style = MaterialTheme.typography.bodyLarge)
        }
        return
    }

    val visible = rows.orEmpty().filter { it.subjectId in allowed }
    val scheme = MaterialTheme.colorScheme

    Scaffold(snackbarHost = { SnackbarHost(snackbar) }) { padding ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            StaffHeader(title = tr("مدیریت تکالیف", "Homework management"), subtitle = if (isAdmin) tr("همهٔ درس‌ها", "All subjects") else Subjects.name(allowed.first()), onBack = onBack)

            // Form (web `admin-section`: subject, title, description, steps, date, time, priority).
            Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainer), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(if (editingId != null) tr("ویرایش تکلیف", "Edit homework") else tr("ثبت تکلیف جدید", "Add new homework"), style = MaterialTheme.typography.titleMedium)

                    if (allowed.size > 1) {
                        Column {
                            OutlinedButton(onClick = { subjectMenu = true }, modifier = Modifier.fillMaxWidth()) {
                                Text(tr("درس: ${Subjects.name(subjectId)}", "Subject: ${Subjects.name(subjectId)}"))
                            }
                            DropdownMenu(expanded = subjectMenu, onDismissRequest = { subjectMenu = false }) {
                                allowed.forEach { id ->
                                    DropdownMenuItem(
                                        text = { Text(Subjects.name(id)) },
                                        onClick = { subjectId = id; subjectMenu = false },
                                    )
                                }
                            }
                        }
                    } else {
                        Text(tr("درس: ${Subjects.name(subjectId)}", "Subject: ${Subjects.name(subjectId)}"), style = MaterialTheme.typography.bodyLarge)
                    }

                    OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text(tr("عنوان", "Title")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = description, onValueChange = { description = it }, label = { Text(tr("توضیح", "Description")) }, minLines = 3, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = stepsText, onValueChange = { stepsText = it }, label = { Text(tr("مراحل (هر خط یک مرحله)", "Steps (one per line)")) }, minLines = 2, modifier = Modifier.fillMaxWidth())

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedButton(onClick = { showDatePicker = true }) {
                            Text(tr("تاریخ تحویل: ${Jalali.full(dueDate)}", "Due date: ${Jalali.full(dueDate)}"))
                        }
                        OutlinedTextField(
                            value = dueTime,
                            onValueChange = { dueTime = it },
                            label = { Text(tr("ساعت", "Time")) },
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                        )
                    }

                    Text(tr("اولویت", "Priority"), style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        PRIORITIES.forEach { (value, label) ->
                            FilterChip(
                                selected = priority == value,
                                onClick = { priority = value },
                                label = { Text(label) },
                            )
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Button(onClick = { save() }, enabled = !busy) {
                            Text(
                                when {
                                    busy -> tr("در حال ذخیره…", "Saving…")
                                    editingId != null -> tr("ذخیرهٔ تغییرات", "Save changes")
                                    else -> tr("ثبت تکلیف", "Add homework")
                                },
                            )
                        }
                        if (editingId != null) TextButton(onClick = { reset() }) { Text(tr("انصراف", "Cancel")) }
                    }
                }
            }

            // List (web "تکالیف ثبت‌شده").
            Text(tr("تکالیف ثبت‌شده", "Recorded homework"), style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(top = 4.dp))
            when {
                loadError -> Text(tr("تکالیف بارگذاری نشد.", "Homework failed to load."), color = scheme.error)
                rows == null -> Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
                visible.isEmpty() -> Text(tr("هنوز تکلیفی ثبت نشده.", "No homework has been added yet."), color = scheme.onSurfaceVariant)
            }
            visible.forEachIndexed { staggerIdx, h -> Box(Modifier.staggeredEnter(staggerIdx)) {
                Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("${Subjects.name(h.subjectId)} • ${h.title}", style = MaterialTheme.typography.titleSmall)
                        Text(dueText(h), style = MaterialTheme.typography.bodySmall, color = scheme.onSurfaceVariant, textAlign = TextAlign.Start)
                        Text(priorityLabel(h.priority), style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)
                        Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth()) {
                            TextButton(onClick = { startEdit(h) }) { Text(tr("ویرایش", "Edit")) }
                            TextButton(onClick = { pendingDelete = h }) { Text(tr("حذف", "Delete"), color = scheme.error) }
                        }
                    }
                }
            } }
            Spacer(Modifier.height(16.dp))
        }
    }

    if (showDatePicker) {
        JalaliDatePickerDialog(
            initial = dueDate,
            onDismiss = { showDatePicker = false },
            onConfirm = { picked ->
                dueDate = picked
                showDatePicker = false
            },
        )
    }

    pendingDelete?.let { h ->
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text(tr("حذف تکلیف", "Delete homework")) },
            text = { Text(tr("تکلیف «${h.title}» حذف شود؟", "Homework «${h.title}» will be deleted?")) },
            confirmButton = {
                TextButton(onClick = {
                    pendingDelete = null
                    deleteNow(h)
                }) { Text(tr("حذف", "Delete"), color = scheme.error) }
            },
            dismissButton = { TextButton(onClick = { pendingDelete = null }) { Text(tr("انصراف", "Cancel")) } },
        )
    }
}
