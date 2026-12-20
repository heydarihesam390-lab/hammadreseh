package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.Homework
import ir.hammadreseh.nativeapp.HomeworkProgress
import ir.hammadreseh.nativeapp.HomeworkReminders
import ir.hammadreseh.nativeapp.PersonalReminders
import ir.hammadreseh.nativeapp.PersonalTask
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.lazy.rememberLazyListState
import ir.hammadreseh.nativeapp.fa
import ir.hammadreseh.nativeapp.Jalali
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material.icons.automirrored.filled.Sort
import androidx.compose.material.icons.filled.AttachFile
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material.icons.automirrored.filled.Undo

private enum class HwFilter(val label: String) {
    PENDING(tr("در انتظار", "Pending")),
    URGENT(tr("فوری و امروز", "Urgent and today")),
    DONE(tr("انجام‌شده", "Done")),
    ALL(tr("همه", "All")),
}

/** Sort menu of the list (web `Sort`). */
private enum class HwSort(val label: String) {
    DUE(tr("بر اساس مهلت", "By due date")),
    PRIORITY(tr("بر اساس اولویت", "By priority")),
    SUBJECT(tr("بر اساس درس", "By subject")),
}

/** Due groups of the list (web `groupOf`). */
private fun dueGroup(hw: Homework): String {
    val d = dueDays(hw)
    return when {
        d < 0 -> tr("عقب‌افتاده", "Overdue")
        d == 0L -> tr("امروز", "Today")
        d == 1L -> tr("فردا", "Tomorrow")
        d < 7 -> tr("این هفته", "This week")
        else -> tr("بعداً", "Later")
    }
}

private fun dueGroups(list: List<Homework>): List<Pair<String, List<Homework>>> {
    val byGroup = list.groupBy { dueGroup(it) }
    return listOf(tr("عقب‌افتاده", "Overdue"), tr("امروز", "Today"), tr("فردا", "Tomorrow"), tr("این هفته", "This week"), tr("بعداً", "Later")).mapNotNull { t -> byGroup[t]?.let { t to it } }
}

private fun sortHomework(list: List<Homework>, sort: HwSort): List<Homework> {
    val collator = java.text.Collator.getInstance(java.util.Locale("fa"))
    val rank = mapOf("high" to 0, "medium" to 1, "low" to 2)
    return when (sort) {
        HwSort.DUE -> list.sortedBy { it.dueAt.toInstant() }
        HwSort.PRIORITY -> list.sortedWith(compareBy<Homework> { rank[it.priority] ?: 1 }.thenBy { it.dueAt.toInstant() })
        HwSort.SUBJECT -> list.sortedWith { a, b -> collator.compare(Subjects.short(a.subjectId), Subjects.short(b.subjectId)) }
    }
}

private val localZone: ZoneId = ZoneId.systemDefault()
private val timeFormat = DateTimeFormatter.ofPattern("HH:mm")

/** Subjects offered in the personal reminder form (the first nine, as on the web). */
private val reminderSubjects = listOf("farsi", "math", "quran", "defense", "religion", "science", "writing", "social", "english")

/** Due choices of the personal reminder: days after the day it is created. */
private val dueChoices get() = listOf(0 to tr("امروز", "Today"), 1 to tr("فردا", "Tomorrow"), 2 to tr("پس‌فردا", "The day after tomorrow"), 7 to tr("هفتهٔ بعد", "Next week"))

/** Whole days from today to the due date, in the device time zone. Negative means overdue. */
private fun dueDays(hw: Homework): Long =
    java.time.temporal.ChronoUnit.DAYS.between(LocalDate.now(localZone), hw.dueAt.atZoneSameInstant(localZone).toLocalDate())

private fun dueLabel(hw: Homework): String {
    val local = hw.dueAt.atZoneSameInstant(localZone)
    val rel = Jalali.relativeWeb(local.toLocalDate(), LocalDate.now(localZone))
    return if (dueDays(hw) < 0) tr("مهلت گذشته • $rel", "Past due • $rel") else tr("مهلت: $rel • ساعت ${local.format(timeFormat).fa()}", "Due: $rel • at ${local.format(timeFormat).fa()}")
}

private fun priorityLabel(p: String): String = when (p) {
    "high" -> tr("فوری", "Urgent")
    "low" -> tr("کم‌اهمیت", "Low priority")
    else -> tr("معمولی", "Normal")
}

private fun matches(filter: HwFilter, hw: Homework, p: HomeworkProgress?): Boolean {
    val done = p?.done == true
    return when (filter) {
        HwFilter.PENDING -> !done
        HwFilter.URGENT -> !done && (hw.priority == "high" || dueDays(hw) <= 0)
        HwFilter.DONE -> done
        HwFilter.ALL -> true
    }
}

@Composable
fun HomeworkScreen(session: AuthSession, onBack: () -> Unit, asTab: Boolean = false) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var official by remember { mutableStateOf<List<Homework>>(emptyList()) }
    var officialProgress by remember { mutableStateOf<Map<String, HomeworkProgress>>(emptyMap()) }
    var personal by remember { mutableStateOf(PersonalReminders.load(context)) }
    var personalDone by remember { mutableStateOf(PersonalReminders.loadDone(context)) }
    var loading by remember { mutableStateOf(true) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var saveError by remember { mutableStateOf<String?>(null) }
    var filter by remember { mutableStateOf(HwFilter.PENDING) }
    var sort by remember { mutableStateOf(HwSort.DUE) }
    var sortMenu by remember { mutableStateOf(false) }
    var doneOpen by remember { mutableStateOf(false) }
    var selectedId by remember { mutableStateOf<String?>(null) }
    var creating by remember { mutableStateOf(false) }

    fun reload() {
        loading = true
        loadError = null
        personal = PersonalReminders.load(context)
        personalDone = PersonalReminders.loadDone(context)
        scope.launch {
            val result = withContext(Dispatchers.IO) {
                runCatching { SupabaseApi.loadHomework(session) to SupabaseApi.loadProgress(session) }
            }
            result.onSuccess { (hw, pr) ->
                official = hw
                officialProgress = pr
                HomeworkReminders.refresh(context, hw, pr.filterValues { it.done }.keys)
            }.onFailure {
                loadError = it.message ?: tr("خطا در دریافت تکالیف.", "Failed to load homework.")
            }
            loading = false
        }
    }

    LaunchedEffect(session.userId) { reload() }


    // Official homework and personal reminders in one list, earliest due first.
    val all = (official + personal.map { it.toHomework(localZone) }).sortedBy { it.dueAt.toInstant() }
    val progress: Map<String, HomeworkProgress> = officialProgress + personal.associate { t ->
        t.id to HomeworkProgress(done = t.id in personalDone, doneAt = null, note = "", stepsDone = emptyList())
    }

    /** Personal reminders are saved on this device. Official homework updates the Supabase row. */
    fun change(hwId: String, next: HomeworkProgress) {
        if (personal.any { it.id == hwId }) {
            PersonalReminders.setDone(context, hwId, next.done)
            personalDone = PersonalReminders.loadDone(context)
            return
        }
        officialProgress = officialProgress + (hwId to next)
        saveError = null
        scope.launch {
            val result = withContext(Dispatchers.IO) { runCatching { SupabaseApi.saveProgress(session, hwId, next) } }
            result.onFailure { saveError = it.message ?: tr("ذخیره انجام نشد.", "Save failed.") }
            HomeworkReminders.refresh(context, official, officialProgress.filterValues { it.done }.keys)
        }
    }

    fun deleteReminder(id: String) {
        PersonalReminders.remove(context, id)
        personal = PersonalReminders.load(context)
        personalDone = PersonalReminders.loadDone(context)
        selectedId = null
    }

    // Web `.fab`: expanded at the top of the list, icon-only once the list scrolls.
    val listState = rememberLazyListState()
    val fabExpanded = listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset == 0

    val selected = all.firstOrNull { it.id == selectedId }
    if (creating) {
        BackHandler { creating = false }
        ReminderForm(
            onSave = { task ->
                PersonalReminders.add(context, task)
                creating = false
                reload()
            },
            onCancel = { creating = false },
        )
        return
    }
    if (selected != null) {
        BackHandler { selectedId = null }
        HomeworkDetail(
            hw = selected,
            progress = progress[selected.id] ?: HomeworkProgress(false, null, "", emptyList()),
            saveError = saveError,
            onChange = { change(selected.id, it) },
            onDelete = if (selected.personal) ({ deleteReminder(selected.id) }) else null,
            onBack = { selectedId = null },
        )
        return
    }

    if (!asTab) BackHandler(onBack = onBack)

    Box(Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.fillMaxSize().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (!asTab) IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
                Column(Modifier.weight(1f)) {
                Text(tr("تکالیف", "Homework"), style = MaterialTheme.typography.headlineSmall)
                val pendingCount = all.count { progress[it.id]?.done != true }
                val doneCount = all.size - pendingCount
                Text(
                    if (pendingCount > 0) tr("${pendingCount.toString().fa()} تکلیف در انتظار • ${doneCount.toString().fa()} انجام‌شده", "${pendingCount.toString().fa()} homework pending • ${doneCount.toString().fa()} done")
                    else tr("همهٔ تکالیف انجام شده‌اند", "All homework is done"),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Box {
                IconButton(onClick = { sortMenu = true }) {
                    Icon(Icons.AutoMirrored.Filled.Sort, contentDescription = tr("مرتب‌سازی تکالیف", "Sort homework"))
                }
                DropdownMenu(expanded = sortMenu, onDismissRequest = { sortMenu = false }) {
                    HwSort.entries.forEach { option ->
                        DropdownMenuItem(
                            text = { Text(if (option == sort) "✓ ${option.label}" else option.label) },
                            onClick = { sort = option; sortMenu = false },
                        )
                    }
                }
            }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                HwFilter.entries.forEach { f ->
                    FilterChip(
                        selected = filter == f,
                        onClick = { filter = f },
                        label = { Text(f.label) },
                    )
                }
            }

            when {
                loading -> Column(Modifier.fillMaxWidth().padding(top = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    ExpressiveLoader(Modifier.size(48.dp))
                }
                loadError != null -> Column(Modifier.fillMaxWidth().padding(top = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(loadError!!, textAlign = TextAlign.Center)
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(onClick = { reload() }) { Text(tr("تلاش دوباره", "Try again")) }
                }
                else -> {
                    val visible = all.filter { matches(filter, it, progress[it.id]) }
                    if (visible.isEmpty()) {
                        Text(
                            tr("تکلیفی در این بخش نیست.", "No homework in this section."),
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.padding(top = 16.dp).fillMaxWidth(),
                            textAlign = TextAlign.Center,
                        )
                    } else {
                        LazyColumn(
                            state = listState,
                            contentPadding = PaddingValues(bottom = 88.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            val listed = if (filter == HwFilter.ALL) visible.filter { progress[it.id]?.done != true } else visible
                            val sorted = sortHomework(listed, sort)
                            if (sort == HwSort.DUE && filter != HwFilter.DONE) {
                                dueGroups(sorted).forEach { (title, group) ->
                                    item(key = "group-$title") { HwGroupTitle(title) }
                                    itemsIndexed(group, key = { _, it -> it.id }) { idx, hw ->
    Box(Modifier.staggeredEnter(minOf(idx, 8))) {
                                        HomeworkCard(hw, progress[hw.id], onClick = { selectedId = hw.id })
                                    }
    }
                                }
                            } else {
                                val title = when {
                                    filter == HwFilter.DONE -> tr("انجام‌شده", "Done")
                                    sort == HwSort.PRIORITY -> tr("بر اساس اولویت", "By priority")
                                    sort == HwSort.SUBJECT -> tr("بر اساس درس", "By subject")
                                    else -> ""
                                }
                                if (title.isNotEmpty() && sorted.isNotEmpty()) item(key = "group-$title") { HwGroupTitle(title) }
                                itemsIndexed(sorted, key = { _, it -> it.id }) { idx, hw ->
    Box(Modifier.staggeredEnter(minOf(idx, 8))) {
                                    HomeworkCard(hw, progress[hw.id], onClick = { selectedId = hw.id })
                                }
    }
                            }
                            if (filter == HwFilter.ALL) {
                                val doneList = sortHomework(all.filter { progress[it.id]?.done == true }, sort)
                                if (doneList.isNotEmpty()) {
                                    item(key = "done-head") {
                                        Row(
                                            Modifier.fillMaxWidth().pressClickable { doneOpen = !doneOpen }.padding(vertical = 10.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Text(tr("انجام‌شده", "Done"), style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
                                            Text(doneList.size.toString().fa(), style = MaterialTheme.typography.labelLarge)
                                            Icon(
                                                if (doneOpen) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                                                contentDescription = if (doneOpen) tr("بستن", "Close") else tr("نمایش", "Show"),
                                                modifier = Modifier.padding(start = 6.dp),
                                            )
                                        }
                                    }
                                    if (doneOpen) {
                                        itemsIndexed(doneList, key = { _, it -> "done-${it.id}" }) { idx, hw ->
    Box(Modifier.staggeredEnter(minOf(idx, 8))) {
                                            HomeworkCard(hw, progress[hw.id], onClick = { selectedId = hw.id })
                                        }
    }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        PrimaryFab(
            label = tr("یادآور شخصی", "Personal reminder"),
            onClick = { creating = true },
            modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp),
            expanded = fabExpanded,
        )
    }
}

@Composable
private fun HwGroupTitle(title: String) {
    Text(
        title,
        style = MaterialTheme.typography.titleSmall,
        color = MaterialTheme.colorScheme.primary,
        modifier = Modifier.padding(top = 12.dp, bottom = 4.dp),
    )
}

@Composable
private fun HwTag(text: String, background: Color, foreground: Color) {
    Box(
        Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(background)
            .padding(horizontal = 8.dp, vertical = 2.dp),
    ) {
        Text(text, style = MaterialTheme.typography.labelSmall, color = foreground)
    }
}

@Composable
private fun HomeworkCard(hw: Homework, p: HomeworkProgress?, onClick: () -> Unit) {
    val done = p?.done == true
    val overdue = !done && dueDays(hw) < 0
    val today = !done && dueDays(hw) == 0L
    val scheme = MaterialTheme.colorScheme
    val dueColor = when {
        done -> scheme.onSurfaceVariant
        overdue -> scheme.error
        today -> scheme.tertiary
        else -> scheme.onSurfaceVariant
    }
    Card(
        modifier = Modifier.fillMaxWidth().pressClickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = animatedColor(if (done) scheme.surfaceVariant else scheme.surface)),
    ) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(Subjects.short(hw.subjectId), style = MaterialTheme.typography.labelLarge, color = scheme.primary)
                if (hw.personal) HwTag(tr("شخصی", "Personal"), scheme.secondaryContainer, scheme.onSecondaryContainer)
                if (!done && hw.priority == "high") HwTag(tr("فوری", "Urgent"), scheme.errorContainer, scheme.onErrorContainer)
            }
            Text(hw.title, style = MaterialTheme.typography.titleMedium)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    if (done) tr("انجام شد", "Done") else dueLabel(hw),
                    style = MaterialTheme.typography.bodySmall,
                    color = dueColor,
                )
                if (hw.attachmentName != null) {
                    Icon(
                        Icons.Filled.AttachFile,
                        contentDescription = tr("پیوست دارد", "Has attachment"),
                        modifier = Modifier.size(14.dp),
                        tint = scheme.onSurfaceVariant,
                    )
                }
            }
            val steps = hw.steps.size
            val stepsDone = p?.stepsDone?.size ?: 0
            val animProgress = animatedProgress(if (steps > 0) stepsDone.toFloat() / steps else 0f)
            if (!done && steps > 0 && stepsDone > 0) {
                Text(
                    tr("$stepsDone/$steps مرحله", "$stepsDone/$steps steps").fa(),
                    style = MaterialTheme.typography.labelSmall,
                    color = scheme.onSurfaceVariant,
                )
                LinearProgressIndicator(
                    progress = { animProgress },
                    modifier = Modifier.fillMaxWidth().height(4.dp),
                )
            }
        }
    }
}

@Composable
private fun HomeworkDetail(
    hw: Homework,
    progress: HomeworkProgress,
    saveError: String?,
    onChange: (HomeworkProgress) -> Unit,
    onDelete: (() -> Unit)?,
    onBack: () -> Unit,
) {
    var note by remember(hw.id) { mutableStateOf(progress.note) }
    var confirmDelete by remember(hw.id) { mutableStateOf(false) }
    var lastDone by remember(hw.id) { mutableStateOf(progress.done) }
    val snackbar = remember { SnackbarHostState() }
    val scheme = MaterialTheme.colorScheme
    val now = OffsetDateTime.now()
    val due = hw.dueAt.atZoneSameInstant(localZone)
    val assigned = hw.assignedAt.atZoneSameInstant(localZone)
    val today = LocalDate.now(localZone)
    val overdue = !progress.done && dueDays(hw) < 0
    val dueToday = !progress.done && dueDays(hw) == 0L

    // Web: after "done", a snackbar offers "واگرد" (undo) for a few seconds.
    LaunchedEffect(progress.done) {
        if (progress.done != lastDone) {
            lastDone = progress.done
            if (progress.done) {
                val result = snackbar.showSnackbar(
                    message = tr("«${hw.title}» انجام‌شده علامت خورد.", "«${hw.title}» marked as done."),
                    actionLabel = tr("واگرد", "Undo"),
                    duration = SnackbarDuration.Short,
                )
                if (result == SnackbarResult.ActionPerformed) {
                    onChange(progress.copy(done = false, doneAt = null))
                }
            }
        }
    }

    Box(Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
                Text(if (hw.personal) tr("یادآور شخصی", "Personal reminder") else tr("جزئیات تکلیف", "Homework details"), style = MaterialTheme.typography.headlineSmall)
            }

            // Hero (web `hwd-hero`): subject, teacher, title and the due tags.
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(Subjects.name(hw.subjectId), style = MaterialTheme.typography.titleSmall, color = scheme.primary)
                    Text(
                        if (hw.personal) tr("یادآور شخصی", "Personal reminder") else Subjects.teacher(hw.subjectId),
                        style = MaterialTheme.typography.bodyMedium,
                        color = scheme.onSurfaceVariant,
                    )
                    Text(hw.title, style = MaterialTheme.typography.headlineSmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        when {
                            progress.done -> HwTag(tr("✓ انجام شد", "✓ Done"), scheme.tertiaryContainer, scheme.onTertiaryContainer)
                            overdue -> HwTag(tr("مهلت گذشته", "Past due"), scheme.errorContainer, scheme.onErrorContainer)
                            else -> HwTag(
                                tr("${Jalali.relativeWeb(due.toLocalDate(), today)} • ساعت ${due.format(timeFormat).fa()}", "${Jalali.relativeWeb(due.toLocalDate(), today)} • at ${due.format(timeFormat).fa()}"),
                                if (dueToday) scheme.tertiaryContainer else scheme.secondaryContainer,
                                if (dueToday) scheme.onTertiaryContainer else scheme.onSecondaryContainer,
                            )
                        }
                        if (hw.priority == "high" && !progress.done) {
                            HwTag(tr("فوری", "Urgent"), scheme.errorContainer, scheme.onErrorContainer)
                        }
                    }
                }
            }

            // Facts (web `hwd-facts`): due date, and for official homework the assigned date and teacher.
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    HwFact(tr("مهلت تحویل", "Due date"), tr("${Jalali.WEEKDAYS[Jalali.schoolDayIndex(due.toLocalDate())]} ${Jalali.full(due.toLocalDate())} • ساعت ${due.format(timeFormat).fa()}", "${Jalali.WEEKDAYS[Jalali.schoolDayIndex(due.toLocalDate())]} ${Jalali.full(due.toLocalDate())} • at ${due.format(timeFormat).fa()}"))
                    if (!hw.personal) {
                        HwFact(tr("تاریخ ارائه", "Assigned on"), "${Jalali.relativeWeb(assigned.toLocalDate(), today)} • ${Jalali.full(assigned.toLocalDate())}")
                        HwFact(tr("دبیر", "Teacher"), Subjects.teacher(hw.subjectId).removePrefix(tr("دبیر ", "Teacher ")))
                    }
                }
            }

            if (hw.description.isNotBlank()) {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(tr("شرح تکلیف", "Description"), style = MaterialTheme.typography.titleSmall)
                        Text(hw.description, style = MaterialTheme.typography.bodyLarge)
                    }
                }
            }

            if (hw.steps.isNotEmpty()) {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(start = 4.dp, top = 4.dp, bottom = 4.dp),
                        ) {
                            Text(tr("مراحل انجام", "Steps"), style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
                            val ratio = progress.stepsDone.size.toFloat() / hw.steps.size
                            CircularProgressIndicator(progress = { ratio }, modifier = Modifier.size(32.dp), strokeWidth = 3.dp)
                            Spacer(Modifier.size(8.dp))
                            Text("${progress.stepsDone.size}/${hw.steps.size}".fa(), style = MaterialTheme.typography.labelMedium)
                        }
                        hw.steps.forEachIndexed { i, step ->
                            val on = progress.stepsDone.contains(i)
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.fillMaxWidth().clickable {
                                    val next = if (on) progress.stepsDone - i else progress.stepsDone + i
                                    onChange(progress.copy(stepsDone = next.sorted()))
                                },
                            ) {
                                Checkbox(checked = on, onCheckedChange = null)
                                Text(step, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
                            }
                        }
                    }
                }
            }

            if (hw.attachmentName != null) {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(tr("پیوست", "Attachment"), style = MaterialTheme.typography.titleSmall)
                        Text(hw.attachmentName, style = MaterialTheme.typography.bodyMedium)
                        val meta = listOfNotNull(hw.attachmentKind, hw.attachmentSize).joinToString(" • ")
                        if (meta.isNotBlank()) {
                            Text(meta, style = MaterialTheme.typography.bodySmall, color = scheme.onSurfaceVariant)
                        }
                        Text(
                            tr("در این نسخه فایل واقعی پیوست وجود ندارد؛ پیش‌نمایش آن فقط نمونه است.", "This version has no real attachment file; the preview is only a sample."),
                            style = MaterialTheme.typography.bodySmall,
                            color = scheme.onSurfaceVariant,
                        )
                    }
                }
            }

            if (!hw.personal) {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(tr("یادداشت (برای معلم هم دیده می‌شود)", "Note (visible to the teacher too)"), style = MaterialTheme.typography.titleSmall)
                        OutlinedTextField(
                            value = note,
                            onValueChange = { if (it.length <= 2000) note = it },
                            modifier = Modifier.fillMaxWidth(),
                            minLines = 3,
                            placeholder = { Text(tr("سؤال‌هایی که باید از معلم بپرسم…", "Questions to ask the teacher…")) },
                        )
                        Button(
                            onClick = { onChange(progress.copy(note = note.trim())) },
                            enabled = note.trim() != progress.note,
                        ) { Text(tr("ذخیرهٔ یادداشت", "Save note")) }
                    }
                }
            }

            // Done bar (web `hwd-bar`): a filled button when open, a status row with "برگرداندن" when done.
            if (progress.done) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(tr("انجام‌شده علامت خورد", "Marked as done"), style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
                    OutlinedButton(onClick = { onChange(progress.copy(done = false, doneAt = null)) }) {
                        Icon(Icons.AutoMirrored.Filled.Undo, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.size(6.dp))
                        Text(tr("برگرداندن", "Restore"))
                    }
                }
            } else {
                Button(
                    onClick = { onChange(progress.copy(done = true, doneAt = now.toString())) },
                    modifier = Modifier.fillMaxWidth().height(50.dp),
                ) {
                    Icon(Icons.Filled.Check, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.size(6.dp))
                    Text(tr("علامت‌گذاری به‌عنوان انجام‌شده", "Mark as done"))
                }
            }

            if (onDelete != null) {
                OutlinedButton(onClick = { confirmDelete = true }, modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.Filled.Delete, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.size(6.dp))
                    Text(tr("حذف یادآور", "Delete reminder"))
                }
            }

            if (saveError != null) {
                Text(saveError, color = scheme.error, style = MaterialTheme.typography.bodySmall)
            }
            Spacer(Modifier.size(8.dp))
        }
        SnackbarHost(snackbar, modifier = Modifier.align(Alignment.BottomCenter).padding(16.dp))
    }

    if (confirmDelete && onDelete != null) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text(tr("یادآور حذف شود؟", "Delete this reminder?")) },
            text = { Text(tr("«${hw.title}» از این دستگاه حذف می‌شود.", "«${hw.title}» will be removed from this device.")) },
            confirmButton = { TextButton(onClick = { confirmDelete = false; onDelete() }) { Text(tr("حذف", "Delete")) } },
            dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text(tr("انصراف", "Cancel")) } },
        )
    }
}

@Composable
private fun HwFact(label: String, value: String) {
    Column {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value.fa(), style = MaterialTheme.typography.bodyLarge)
    }
}

/** Form for a personal reminder. Kept on this device only. */
@Composable
private fun ReminderForm(onSave: (PersonalTask) -> Unit, onCancel: () -> Unit) {
    val context = LocalContext.current
    var title by remember { mutableStateOf("") }
    var subject by remember { mutableStateOf("math") }
    var due by remember { mutableStateOf(1) }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onCancel) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
            Text(tr("یادآور شخصی", "Personal reminder"), style = MaterialTheme.typography.headlineSmall)
        }

        OutlinedTextField(
            value = title,
            onValueChange = { if (it.length <= 80) title = it },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text(tr("عنوان یادآور", "Reminder title")) },
            placeholder = { Text(tr("مثلاً مرور فصل ۱ علوم", "For example, review chapter 1 of science")) },
        )
        Text(
            tr("فقط روی همین دستگاه ذخیره می‌شود و برای معلم ارسال نمی‌شود.", "Saved only on this device and not sent to the teacher."),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        Text(tr("درس", "Subject"), style = MaterialTheme.typography.titleSmall)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
            reminderSubjects.forEach { id ->
                FilterChip(
                    selected = subject == id,
                    onClick = { subject = id },
                    label = { Text(Subjects.name(id)) },
                )
            }
        }

        Text(tr("مهلت", "Due"), style = MaterialTheme.typography.titleSmall)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
            dueChoices.forEach { (value, label) ->
                FilterChip(
                    selected = due == value,
                    onClick = { due = value },
                    label = { Text(label) },
                )
            }
        }

        Button(
            onClick = {
                val t = title.trim()
                if (t.isEmpty()) return@Button
                onSave(
                    PersonalTask(
                        id = PersonalReminders.newId(),
                        title = t,
                        subjectId = subject,
                        dueOffset = due,
                        createdAt = System.currentTimeMillis(),
                    ),
                )
            },
            enabled = title.trim().isNotEmpty(),
            modifier = Modifier.fillMaxWidth(),
        ) { Text(tr("ذخیره", "Save")) }
    }
}
