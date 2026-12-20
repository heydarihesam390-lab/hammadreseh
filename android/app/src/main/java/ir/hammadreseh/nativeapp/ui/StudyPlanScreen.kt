package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.lazy.LazyColumn as LazyColumnPlan
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.foundation.layout.ColumnScope
import kotlin.math.roundToInt

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.HomeRules
import ir.hammadreseh.nativeapp.Jalali
import ir.hammadreseh.nativeapp.LocalStudy
import ir.hammadreseh.nativeapp.StudyPlanItem
import ir.hammadreseh.nativeapp.Subjects
import java.time.LocalDate

/** Study-time choices, as in the web app (STUDY_QUICK_MINUTES / GOAL_QUICK_MINUTES). */
private val SESSION_MINUTES = listOf(15, 30, 45, 60, 90)
private val GOAL_MINUTES = listOf(30, 60, 90, 120, 180)

/** Human-readable duration, e.g. 90 → "۱ ساعت و ۳۰ دقیقه". */
fun durationText(minutes: Int): String {
    val h = minutes / 60
    val m = minutes % 60
    return when {
        h == 0 -> tr("${Jalali.digits(m)} دقیقه", "${Jalali.digits(m)} min")
        m == 0 -> tr("${Jalali.digits(h)} ساعت", "${Jalali.digits(h)} hours")
        else -> tr("${Jalali.digits(h)} ساعت و ${Jalali.digits(m)} دقیقه", "${Jalali.digits(h)} hours and ${Jalali.digits(m)} min")
    }
}

/** Weekly study plan (برنامهٔ مطالعه) with the daily goal, stored on this device. */
private val SHORT_WEEKDAYS get() = listOf(tr("ش", "Sa"), tr("ی", "Su"), tr("د", "Mo"), tr("س", "Tu"), tr("چ", "We"), tr("پ", "Th"), tr("ج", "Fr"))

@Composable
fun StudyPlanScreen(onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val context = LocalContext.current
    val scheme = MaterialTheme.colorScheme
    val isDark = LocalHamColors.current.isDark
    val today = remember { HomeRules.tehranNow().toLocalDate() }
    val todayIdx = remember { Jalali.schoolDayIndex(today) }
    var version by remember { mutableIntStateOf(0) }
    val plan = remember(version) { LocalStudy.plan(context) }
    val sessions = remember(version) { LocalStudy.sessions(context) }
    val goal = remember(version) { LocalStudy.goal(context) }
    var day by rememberSaveable { mutableIntStateOf(todayIdx) }
    var editing by remember { mutableStateOf<StudyPlanItem?>(null) }
    var creating by remember { mutableStateOf(false) }
    var goalOpen by remember { mutableStateOf(false) }

    // `weekDates(now)`: Saturday … Friday of the current school week.
    val dates = (0..6).map { i -> today.minusDays((todayIdx - i).toLong()) }
    val dayDate = dates[day]
    val dayIso = dayDate.toString()
    val doneIds = sessions.map { it.id }.toSet()
    val dayItems = plan.filter { day in it.days }.sortedBy { LocalStudy.minutesOf(it.start) }
    val canTick = !dayDate.isAfter(today)
    val plannedTotal = dayItems.sumOf { it.minutes }
    val doneCount = dayItems.count { doneIds.contains(LocalStudy.entryId(it.id, dayIso)) }
    val dayParts = Jalali.parts(dayDate)

    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 12.dp)) {
        // Header: back, title and the daily goal, as the web Reports page.
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
            Column(Modifier.weight(1f)) {
                Text(tr("برنامهٔ مطالعه", "Study plan"), style = MaterialTheme.typography.headlineSmall, color = scheme.onSurface)
                Text(
                    if (goal != null) tr("هدف روزانه: ${durationText(goal)}", "Daily goal: ${durationText(goal)}") else tr("هدف روزانه تعیین نشده است", "No daily goal set"),
                    style = MaterialTheme.typography.bodyMedium,
                    color = scheme.onSurfaceVariant,
                )
            }
            TextButton(onClick = { goalOpen = true }) { Text(if (goal == null) tr("تعیین هدف", "Set goal") else tr("تغییر هدف", "Change goal")) }
        }

        // `.dp-day` tabs: short name, day number, up to three dots for planned sessions, and "امروز" on today.
        Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            (0..6).forEach { i ->
                val selected = i == day
                val count = plan.count { i in it.days }
                Column(
                    Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(20.dp))
                        .background(if (selected) scheme.primaryContainer else Color.Transparent)
                        .clickable { day = i }
                        .padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text(
                        SHORT_WEEKDAYS[i],
                        style = MaterialTheme.typography.labelMedium,
                        color = if (selected) scheme.onPrimaryContainer else scheme.onSurfaceVariant,
                    )
                    Text(
                        Jalali.digits(Jalali.parts(dates[i]).third),
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = if (selected) scheme.onPrimaryContainer else scheme.onSurface,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                        repeat(minOf(count, 3)) {
                            Box(Modifier.size(4.dp).clip(CircleShape).background(if (selected) scheme.onPrimaryContainer else scheme.primary))
                        }
                    }
                    if (i == todayIdx) {
                        Text(tr("امروز", "Today"), style = MaterialTheme.typography.labelSmall, color = scheme.tertiary)
                    }
                }
            }
        }

        // `.section-head`: day title and the summary line.
        Row(
            Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                "${Jalali.WEEKDAYS[day]} ${Jalali.digits(dayParts.third)} ${Jalali.MONTHS[dayParts.second]}",
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = scheme.onSurface,
                modifier = Modifier.weight(1f),
            )
            if (dayItems.isNotEmpty()) {
                Text(
                    tr("${Jalali.digits(dayItems.size)} جلسه • ${durationText(plannedTotal)}", "${Jalali.digits(dayItems.size)} sessions • ${durationText(plannedTotal)}") +
                        if (canTick) tr(" • ${Jalali.digits(doneCount)} انجام‌شده", " • ${Jalali.digits(doneCount)} done") else "",
                    style = MaterialTheme.typography.labelLarge,
                    color = scheme.onSurfaceVariant,
                )
            }
        }

        if (dayItems.isEmpty()) {
            Column(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(scheme.surfaceContainer).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(tr("برای ${Jalali.WEEKDAYS[day]} برنامه‌ای نچیده‌اید", "For ${Jalali.WEEKDAYS[day]} you have not planned any sessions"), style = MaterialTheme.typography.titleSmall, color = scheme.onSurface)
                Text(
                    tr("زمان و مدت هر جلسهٔ مطالعه را خودتان تعیین کنید. هر جلسه می‌تواند هر هفته در چند روز تکرار شود.", "Set the time and length of each study session yourself. Each session can repeat on several days every week."),
                    style = MaterialTheme.typography.bodyMedium,
                    color = scheme.onSurfaceVariant,
                )
            }
        } else {
            LazyColumnPlan(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                itemsIndexed(dayItems, key = { _, p -> p.id }) { i, p ->
                    // `.list-group` corners: first and last rounded 20, the rest 4.
                    val shape = when {
                        dayItems.size == 1 -> RoundedCornerShape(20.dp)
                        i == 0 -> RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 4.dp, bottomEnd = 4.dp)
                        i == dayItems.lastIndex -> RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp, bottomStart = 20.dp, bottomEnd = 20.dp)
                        else -> RoundedCornerShape(4.dp)
                    }
                    val done = doneIds.contains(LocalStudy.entryId(p.id, dayIso))
                    val palette = subjectPalette(Subjects.color(p.subjectId), isDark)
                    val end = LocalStudy.endOf(p.start, p.minutes)
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(shape)
                            .background(scheme.surfaceContainer)
                            .heightIn(min = 64.dp)
                            .padding(start = 4.dp, end = 16.dp, top = 12.dp, bottom = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (canTick) {
                            CompleteCheck(checked = done, accent = palette.accent, label = tr("انجام شد: ${Subjects.name(p.subjectId)}، ساعت ${Jalali.clock(LocalStudy.minutesOf(p.start))}", "Done: ${Subjects.name(p.subjectId)}, at ${Jalali.clock(LocalStudy.minutesOf(p.start))}")) { value ->
                                LocalStudy.setPlanDone(context, p, dayIso, value)
                                version++
                            }
                        } else {
                            SubjectTile(p.subjectId, 40.dp, isDark)
                        }
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f).clickable { editing = p }) {
                            Text(
                                Subjects.name(p.subjectId),
                                style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium),
                                color = scheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                tr("${Jalali.clock(LocalStudy.minutesOf(p.start))} تا ${Jalali.clock(LocalStudy.minutesOf(end))} • ${durationText(p.minutes)}", "${Jalali.clock(LocalStudy.minutesOf(p.start))} to ${Jalali.clock(LocalStudy.minutesOf(end))} • ${durationText(p.minutes)}") +
                                    if (p.days.size > 1) tr(" • ${Jalali.digits(p.days.size)} روز در هفته", " • ${Jalali.digits(p.days.size)} days a week") else "",
                                style = MaterialTheme.typography.bodySmall,
                                color = scheme.onSurfaceVariant,
                            )
                        }
                        if (!canTick) {
                            Box(
                                Modifier.height(24.dp).clip(RoundedCornerShape(8.dp)).background(scheme.surfaceContainerHighest).padding(horizontal = 8.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(tr("پیش رو", "Upcoming"), style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)
                            }
                        } else {
                            Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = null, tint = scheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        }

        Text(
            tr("برنامه هر هفته تکرار می‌شود. با تیک‌زدن یک جلسه، مدت آن در «گزارش» ثبت می‌شود. همه‌چیز فقط روی همین دستگاه ذخیره می‌شود.", "The plan repeats every week. Ticking a session records its time in the report. Everything is saved only on this device."),
            style = MaterialTheme.typography.bodySmall,
            color = scheme.onSurfaceVariant,
            modifier = Modifier.padding(top = 8.dp),
        )

        Button(
            onClick = { creating = true },
            modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
        ) {
            Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(tr("جلسهٔ تازه", "New session"))
        }
    }

    if (creating || editing != null) {
        PlanSheet(
            initial = editing,
            defaultDay = day,
            onDismiss = { creating = false; editing = null },
            onSave = { item ->
                LocalStudy.savePlan(context, plan.filter { it.id != item.id } + item)
                creating = false
                editing = null
                version++
            },
            onDelete = editing?.let { current ->
                {
                    LocalStudy.savePlan(context, plan.filter { it.id != current.id })
                    editing = null
                    version++
                }
            },
        )
    }

    if (goalOpen) {
        GoalSheet(
            current = goal,
            onDismiss = { goalOpen = false },
            onSave = { minutes ->
                LocalStudy.setGoal(context, minutes)
                goalOpen = false
                version++
            },
        )
    }
}

/** `PlanSheet` on the web: a bottom sheet to add or edit one recurring session. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PlanSheet(
    initial: StudyPlanItem?,
    defaultDay: Int,
    onDismiss: () -> Unit,
    onSave: (StudyPlanItem) -> Unit,
    onDelete: (() -> Unit)?,
) {
    val scheme = MaterialTheme.colorScheme
    val startInitial = initial?.start ?: "17:00"
    var subject by remember { mutableStateOf(initial?.subjectId ?: "math") }
    var days by remember { mutableStateOf(initial?.days ?: listOf(defaultDay)) }
    var hour by remember { mutableIntStateOf(LocalStudy.minutesOf(startInitial) / 60) }
    var minute by remember { mutableIntStateOf((LocalStudy.minutesOf(startInitial) % 60) / 5 * 5) }
    var minutes by remember { mutableIntStateOf(initial?.minutes ?: 45) }
    val start = "%02d:%02d".format(hour, minute)
    val valid = days.isNotEmpty()

    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(start = 24.dp, end = 24.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(if (initial == null) tr("جلسهٔ مطالعهٔ تازه", "New study session") else tr("ویرایش جلسهٔ مطالعه", "Edit study session"), style = MaterialTheme.typography.titleLarge, color = scheme.onSurface)

            Text(tr("درس", "Subject"), style = MaterialTheme.typography.titleSmall, color = scheme.onSurface)
            Subjects.reportable().chunked(3).forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    row.forEach { (id, name) ->
                        FilterChip(
                            selected = subject == id,
                            onClick = { subject = id },
                            label = { Text(name, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.labelSmall) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }

            Text(tr("روزهای هفته", "Days of the week"), style = MaterialTheme.typography.titleSmall, color = scheme.onSurface)
            Jalali.WEEKDAYS.chunked(4).forEachIndexed { r, names ->
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    names.forEachIndexed { c, name ->
                        val i = r * 4 + c
                        FilterChip(
                            selected = i in days,
                            onClick = { days = if (i in days) days - i else (days + i).sorted() },
                            label = { Text(name, maxLines = 1, style = MaterialTheme.typography.labelSmall) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
            if (days.isEmpty()) {
                Text(tr("دست‌کم یک روز را انتخاب کنید.", "Select at least one day."), style = MaterialTheme.typography.bodySmall, color = scheme.error)
            }

            Text(tr("ساعت شروع", "Start time"), style = MaterialTheme.typography.titleSmall, color = scheme.onSurface)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumberDropdown(hour, (0..23).toList(), Modifier.weight(1f)) { hour = it }
                Text(":", style = MaterialTheme.typography.titleLarge, color = scheme.onSurface)
                NumberDropdown(minute, (0..55 step 5).toList(), Modifier.weight(1f)) { minute = it }
            }
            Text(
                tr("پایان جلسه: ساعت ${Jalali.clock(LocalStudy.minutesOf(LocalStudy.endOf(start, minutes)))}", "Session ends at ${Jalali.clock(LocalStudy.minutesOf(LocalStudy.endOf(start, minutes)))}"),
                style = MaterialTheme.typography.bodySmall,
                color = scheme.onSurfaceVariant,
            )

            Text(tr("مدت", "Duration"), style = MaterialTheme.typography.titleSmall, color = scheme.onSurface)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Bottom) {
                Text(Jalali.digits(minutes), style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.ExtraBold), color = scheme.onSurface)
                Spacer(Modifier.width(6.dp))
                Text(tr("دقیقه", "min"), style = MaterialTheme.typography.labelLarge, color = scheme.onSurfaceVariant)
            }
            Slider(
                value = minutes.toFloat(),
                onValueChange = { minutes = ((it / 5).roundToInt() * 5).coerceIn(10, 180) },
                valueRange = 10f..180f,
                steps = 33,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                SESSION_MINUTES.forEach { m ->
                    FilterChip(selected = minutes == m, onClick = { minutes = m }, label = { Text(durationText(m), style = MaterialTheme.typography.labelSmall) })
                }
            }

            Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                if (onDelete != null) {
                    TextButton(onClick = onDelete) { Text(tr("حذف", "Delete"), color = scheme.error) }
                }
                Spacer(Modifier.weight(1f))
                TextButton(onClick = onDismiss) { Text(tr("انصراف", "Cancel")) }
                Button(
                    enabled = valid,
                    onClick = {
                        onSave(StudyPlanItem(initial?.id ?: ("pl-" + System.currentTimeMillis().toString(36)), subject, days.sorted(), start, minutes))
                    },
                ) { Text(tr("ذخیره", "Save")) }
            }
        }
    }
}

/** A compact value picker for the hour and minute of a session start. */
@Composable
private fun NumberDropdown(value: Int, options: List<Int>, modifier: Modifier, onSelect: (Int) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box(modifier) {
        OutlinedButton(onClick = { open = true }, modifier = Modifier.fillMaxWidth()) {
            Text(twoDigits(value), style = MaterialTheme.typography.titleMedium)
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            options.forEach { option ->
                DropdownMenuItem(
                    text = { Text(twoDigits(option)) },
                    onClick = { onSelect(option); open = false },
                )
            }
        }
    }
}

private fun twoDigits(n: Int): String = Jalali.digits(n).let { if (it.length < 2) tr("۰$it", "0$it") else it }

/** `GoalSheet` on the web: the daily study goal, 15 to 360 minutes in steps of 15. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun GoalSheet(current: Int?, onDismiss: () -> Unit, onSave: (Int?) -> Unit) {
    val scheme = MaterialTheme.colorScheme
    var value by remember { mutableIntStateOf(current ?: 90) }
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(
            Modifier.fillMaxWidth().padding(start = 24.dp, end = 24.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(tr("هدف مطالعهٔ روزانه", "Daily study goal"), style = MaterialTheme.typography.titleLarge, color = scheme.onSurface)
            Text(
                tr("چند دقیقه در روز می‌خواهید درس بخوانید؟ این عدد فقط برای مقایسه در نمودار و صفحهٔ خانه استفاده می‌شود.", "How many minutes a day do you want to study? This number is only used for comparison in the chart and on the home page."),
                style = MaterialTheme.typography.bodyMedium,
                color = scheme.onSurfaceVariant,
            )
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Bottom) {
                Text(Jalali.digits(value), style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.ExtraBold), color = scheme.onSurface)
                Spacer(Modifier.width(6.dp))
                Text(tr("دقیقه در روز", "minutes a day"), style = MaterialTheme.typography.labelLarge, color = scheme.onSurfaceVariant)
            }
            Slider(
                value = value.toFloat(),
                onValueChange = { value = ((it / 15).roundToInt() * 15).coerceIn(15, 360) },
                valueRange = 15f..360f,
                steps = 22,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                GOAL_MINUTES.forEach { m ->
                    FilterChip(selected = value == m, onClick = { value = m }, label = { Text(durationText(m), style = MaterialTheme.typography.labelSmall) })
                }
            }
            Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                if (current != null) {
                    TextButton(onClick = { onSave(null) }) { Text(tr("برداشتن هدف", "Remove goal"), color = scheme.error) }
                }
                Spacer(Modifier.weight(1f))
                TextButton(onClick = onDismiss) { Text(tr("انصراف", "Cancel")) }
                Button(onClick = { onSave(value) }) { Text(tr("ذخیره", "Save")) }
            }
        }
    }
}
