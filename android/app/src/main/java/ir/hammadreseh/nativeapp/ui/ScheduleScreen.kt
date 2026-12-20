package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.Bells
import ir.hammadreseh.nativeapp.StudyRules
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.TimetableSlot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val weekdays get() = listOf(tr("شنبه", "Saturday"), tr("یکشنبه", "Sunday"), tr("دوشنبه", "Monday"), tr("سه‌شنبه", "Tuesday"), tr("چهارشنبه", "Wednesday"), tr("پنجشنبه", "Thursday"), tr("جمعه", "Friday"))
private val periodNames get() = listOf("", tr("زنگ اول", "1st period"), tr("زنگ دوم", "2nd period"), tr("زنگ سوم", "3rd period"), tr("زنگ چهارم", "4th period"))
private val periodShort get() = listOf("", tr("زنگ ۱", "Period 1"), tr("زنگ ۲", "Period 2"), tr("زنگ ۳", "Period 3"), tr("زنگ ۴", "Period 4"))

/** Weekly timetable of the student's class, read from `class_content`. Matches the web grid: days in rows, periods in columns. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ScheduleScreen(session: AuthSession, classCode: String, onBack: () -> Unit, asTab: Boolean = false) {
    if (!asTab) BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val cacheKey = "schedule:${session.userId}:$classCode"
    var days by remember { mutableStateOf(ScreenCache.get<List<List<TimetableSlot>>>(cacheKey)) }
    var error by remember { mutableStateOf<String?>(null) }
    var refreshing by remember { mutableStateOf(false) }

    fun reload() {
        error = null
        scope.launch {
            val result = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadTimetable(session, classCode) } }
            refreshing = false
            result.onSuccess {
                days = it
                ScreenCache.put(cacheKey, it)
            }.onFailure { error = it.message ?: tr("خطا در دریافت برنامه.", "Failed to load the schedule.") }
        }
    }

    // Loaded once; later visits reuse it. Pull down to load again.
    LaunchedEffect(session.userId, classCode) {
        if (classCode.isNotBlank() && days == null) reload()
    }

    // Tehran clock, refreshed every 30 seconds so the live period stays correct.
    val now by produceState(initialValue = java.time.ZonedDateTime.now(StudyRules.tehran)) {
        while (true) {
            delay(30_000)
            value = java.time.ZonedDateTime.now(StudyRules.tehran)
        }
    }
    val live = Bells.current(now)
    val liveDay = Bells.weekIndex(now)

    val pull = rememberPullToRefreshState()
    PullToRefreshBox(
        isRefreshing = refreshing,
        onRefresh = { refreshing = true; reload() },
        state = pull,
        modifier = Modifier.fillMaxSize(),
        indicator = { PullLoader(pull, refreshing) },
    ) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (!asTab) IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
                Text(tr("برنامهٔ هفتگی", "Weekly schedule"), style = MaterialTheme.typography.headlineSmall)
            }

            if (classCode.isBlank()) {
                Text(
                    tr("کلاس شما هنوز ثبت نشده است. با مدرسه تماس بگیرید.", "Your class is not registered yet. Contact the school."),
                    modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
                    textAlign = TextAlign.Center,
                )
                return@Column
            }

            val current = days
            when {
                error != null -> Column(Modifier.fillMaxWidth().padding(top = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(error!!, textAlign = TextAlign.Center)
                    OutlinedButton(onClick = { reload() }) { Text(tr("تلاش دوباره", "Try again")) }
                }
                current == null -> Column(Modifier.fillMaxWidth().padding(top = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    ExpressiveLoader(Modifier.size(48.dp))
                }
                current.isEmpty() -> Text(
                    tr("برنامهٔ این کلاس هنوز ثبت نشده است.", "This class's schedule has not been added yet."),
                    modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
                    textAlign = TextAlign.Center,
                )
                else -> WeekGrid(
                    days = current,
                    liveDay = if (live != null) liveDay else -1,
                    livePeriod = if (live != null) live.period - 1 else -1,
                )
            }
        }
    }
}

/** Table: a row per school day, a column per period (web `week-grid`). Past lessons are muted, the running one is outlined. */
@Composable
private fun WeekGrid(days: List<List<TimetableSlot>>, liveDay: Int, livePeriod: Int) {
    val scheme = MaterialTheme.colorScheme
    val periods = maxOf(4, days.maxOf { it.size })
    val dark = LocalHamColors.current.isDark
    val labelW = 64.dp
    val cellW = 76.dp

    Column(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.width(labelW), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.CalendarMonth, contentDescription = null, tint = scheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
            }
            for (p in 1..periods) {
                Box(Modifier.width(cellW).padding(vertical = 4.dp), contentAlignment = Alignment.Center) {
                    Text(periodShort.getOrElse(p) { tr("زنگ $p", "Period $p") }, style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)
                }
            }
        }
        days.forEachIndexed { d, slots ->
            val isToday = d == liveDay
            val past = liveDay in 0..6 && (d < liveDay)
            Row(
                Modifier.fillMaxWidth().background(if (isToday) scheme.primaryContainer.copy(alpha = 0.35f) else Color.Transparent, RoundedCornerShape(12.dp)),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.width(labelW).padding(start = 4.dp), horizontalAlignment = Alignment.Start) {
                    Text(
                        weekdays.getOrElse(d) { "" },
                        style = MaterialTheme.typography.labelLarge,
                        color = if (isToday) scheme.primary else scheme.onSurface,
                    )
                    if (isToday) Text(tr("امروز", "Today"), style = MaterialTheme.typography.labelSmall, color = scheme.onPrimary,
                        modifier = Modifier.background(scheme.primary, RoundedCornerShape(50)).padding(horizontal = 6.dp))
                }
                for (p in 0 until periods) {
                    val slot = slots.getOrNull(p)
                    val state = when {
                        isToday && p < livePeriod -> CellState.PAST
                        isToday && p == livePeriod -> CellState.LIVE
                        past -> CellState.PAST
                        else -> CellState.UPCOMING
                    }
                    LessonCell(slot, state, dark, Modifier.width(cellW))
                }
            }
        }
    }
}

private enum class CellState { PAST, LIVE, UPCOMING }

@Composable
private fun LessonCell(slot: TimetableSlot?, state: CellState, dark: Boolean, modifier: Modifier) {
    val scheme = MaterialTheme.colorScheme
    Box(modifier.padding(3.dp).height(72.dp), contentAlignment = Alignment.Center) {
        if (slot == null) {
            Box(
                Modifier.fillMaxSize().border(1.dp, scheme.outlineVariant, RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text("—", style = MaterialTheme.typography.labelSmall, color = scheme.outline)
            }
            return@Box
        }
        val halves = slot.halves
        Column(
            Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            halves.forEach { lesson ->
                val palette = subjectPalette(Subjects.color(lesson.subjectId), dark)
                val container = when (state) {
                    CellState.PAST -> scheme.surfaceContainerHighest
                    else -> palette.container
                }
                val content = when (state) {
                    CellState.PAST -> scheme.onSurfaceVariant
                    else -> palette.onContainer
                }
                Box(
                    Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(container)
                        .then(if (state == CellState.LIVE) Modifier.border(2.dp, palette.accent, RoundedCornerShape(12.dp)) else Modifier),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                        Icon(
                            if (state == CellState.LIVE) Icons.Filled.CalendarMonth else subjectIcon(lesson.subjectId),
                            contentDescription = null,
                            tint = if (state == CellState.LIVE) palette.accent else content,
                            modifier = Modifier.size(if (halves.size > 1) 12.dp else 16.dp),
                        )
                        Text(
                            Subjects.short(lesson.subjectId),
                            style = MaterialTheme.typography.labelSmall,
                            color = content,
                            textAlign = TextAlign.Center,
                            maxLines = 2,
                        )
                    }
                }
            }
        }
    }
}
