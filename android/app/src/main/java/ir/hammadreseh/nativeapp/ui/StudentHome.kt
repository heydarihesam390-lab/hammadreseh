package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.ui.unit.sp
import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.filled.Assignment
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Checklist
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.EventAvailable
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.WbSunny
import androidx.compose.material.icons.filled.NightsStay
import androidx.compose.material.icons.filled.Coffee
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.offset
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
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
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AccountInfo
import ir.hammadreseh.nativeapp.Announcement
import ir.hammadreseh.nativeapp.AnnouncementReads
import ir.hammadreseh.nativeapp.AttendanceRow
import ir.hammadreseh.nativeapp.AttendanceSummary
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.DayStatus
import ir.hammadreseh.nativeapp.DaySlot
import ir.hammadreseh.nativeapp.Homework
import ir.hammadreseh.nativeapp.HomeRules
import ir.hammadreseh.nativeapp.HomeStats
import ir.hammadreseh.nativeapp.HomeworkProgress
import ir.hammadreseh.nativeapp.Jalali
import ir.hammadreseh.nativeapp.PersonalReminders
import ir.hammadreseh.nativeapp.Phase
import ir.hammadreseh.nativeapp.PointRow
import ir.hammadreseh.nativeapp.Role
import ir.hammadreseh.nativeapp.LocalStudy
import ir.hammadreseh.nativeapp.StudyPlanItem
import ir.hammadreseh.nativeapp.StudySession
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.TimetableSlot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.LocalDate
import java.time.ZonedDateTime
import java.time.ZoneId
import ir.hammadreseh.nativeapp.fa

/** Routes the home cards open (same names as the MainScreen pages). */
private object Route {
    const val GRADES = "grades"
    const val ATTENDANCE = "attendance"
    const val STUDY = "study"
    const val ANNOUNCEMENTS = "announcements"
    const val EXAMS = "exams"
    const val REQUESTS = "requests"
    const val HOMEWORK = "homework"
    const val POINTS = "points"
    const val SCHEDULE = "schedule"
    const val PLAN = "plan"
}

/** Entry point for the home tab: students get the student home, everyone else the section grid. */
@Composable
fun HomeScreen(session: AuthSession, account: AccountInfo, onOpen: (String) -> Unit, onProfile: () -> Unit) {
    if (account.role == Role.STUDENT) {
        StudentHome(session, account, onOpen, onProfile)
    } else {
        SectionsHome(account, onOpen)
    }
}

/** Everything the student home shows, loaded once per visit. */
private data class HomeData(
    val timetable: List<List<TimetableSlot>>,
    val official: List<Homework>,
    val progress: Map<String, HomeworkProgress>,
    val personal: List<Homework>,
    val personalDone: Set<String>,
    val gradeCount: Int,
    val attendance: List<AttendanceRow>,
    val plan: List<StudyPlanItem>,
    val sessions: List<StudySession>,
    val goal: Int?,
    val points: List<PointRow>,
    val announcements: List<Announcement>,
    val reads: Map<String, Boolean>,
)

private suspend fun loadHome(session: AuthSession, classCode: String, context: Context, today: LocalDate): HomeData =
    withContext(Dispatchers.IO) {
        fun <T> attempt(default: T, block: () -> T): T = runCatching(block).getOrDefault(default)
        val zone = ZoneId.of("Asia/Tehran")
        HomeData(
            timetable = attempt(emptyList()) { if (classCode.isBlank()) emptyList() else SupabaseApi.loadTimetable(session, classCode) },
            official = attempt(emptyList()) { SupabaseApi.loadHomework(session) },
            progress = attempt(emptyMap()) { SupabaseApi.loadProgress(session) },
            personal = PersonalReminders.load(context).map { it.toHomework(zone) },
            personalDone = PersonalReminders.loadDone(context),
            gradeCount = attempt(0) { SupabaseApi.loadGrades(session).size },
            attendance = attempt(emptyList()) { SupabaseApi.loadAttendance(session) },
            plan = LocalStudy.plan(context),
            sessions = LocalStudy.sessions(context),
            goal = LocalStudy.goal(context),
            points = attempt(emptyList()) { SupabaseApi.loadPoints(session) },
            announcements = attempt(emptyList()) { SupabaseApi.loadAnnouncements(session, classCode) },
            reads = AnnouncementReads.load(context),
        )
    }

private fun greeting(hour: Int): String = when {
    hour < 5 -> tr("شب بخیر", "Good night")
    hour < 12 -> tr("صبح بخیر", "Good morning")
    hour < 17 -> tr("روز بخیر", "Good day")
    hour < 20 -> tr("عصر بخیر", "Good evening")
    else -> tr("شب بخیر", "Good night")
}

/** Persian signed number for points, e.g. "+۵" or "−۳". */
private fun signed(n: Int): String = when {
    n > 0 -> "+" + Jalali.digits(n)
    n < 0 -> "−" + Jalali.digits(-n)
    else -> Jalali.digits(0)
}

private fun roomOf(subjectId: String, classCode: String): String =
    if (subjectId == "pe") tr("سالن ورزش", "Gym") else if (classCode.isBlank()) tr("کلاس", "Class") else tr("کلاس $classCode", "Class $classCode")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun StudentHome(session: AuthSession, account: AccountInfo, onOpen: (String) -> Unit, onProfile: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val dark = LocalHamColors.current.isDark
    val classCode = account.profile.className.trim()
    val now by produceState(initialValue = HomeRules.tehranNow()) {
        while (true) {
            delay(30_000)
            value = HomeRules.tehranNow()
        }
    }
    val today = now.toLocalDate()
    val cacheKey = "home:${session.userId}"
    var data by remember { mutableStateOf(ScreenCache.get<HomeData>(cacheKey)) }
    var reloadKey by remember { mutableStateOf(0) }
    var refreshing by remember { mutableStateOf(false) }
    var lessonTarget by remember { mutableStateOf<Pair<Int, DaySlot>?>(null) }

    // Loaded once per session; later visits reuse it. Pull down to load again.
    LaunchedEffect(session.userId, classCode, reloadKey) {
        if (reloadKey == 0 && data != null) return@LaunchedEffect
        val fresh = loadHome(session, classCode, context, today)
        data = fresh
        ScreenCache.put(cacheKey, fresh)
        refreshing = false
    }

    val d = data
    val fullName = account.profile.fullName.trim()
    val firstName = fullName.split(" ").firstOrNull().orEmpty().ifBlank { tr("کاربر", "User") }
    val initials = fullName.split(" ").filter { it.isNotBlank() }.take(2).joinToString("") { it.take(1) }.ifBlank { tr("؟", "?") }

    val pull = rememberPullToRefreshState()
    PullToRefreshBox(
        isRefreshing = refreshing,
        onRefresh = { refreshing = true; reloadKey++ },
        state = pull,
        modifier = Modifier.fillMaxSize(),
        indicator = { PullLoader(pull, refreshing) },
    ) {
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 12.dp),
    ) {
        // Top bar: brand, notifications, avatar (the non-Android home bar).
        val unread = d?.let { data -> data.announcements.count { AnnouncementReads.isUnread(it, data.reads) } } ?: 0
        Row(
            Modifier
                .fillMaxWidth()
                .padding(start = 12.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                BrandMark(size = 36.dp, color = MaterialTheme.colorScheme.primary, glyph = MaterialTheme.colorScheme.onPrimary)
                Text(
                    tr("هم‌مدرسه", "HamMadreseh"),
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                    color = MaterialTheme.colorScheme.onSurface,
                )
            }
            IconButton(onClick = { onOpen(Route.ANNOUNCEMENTS) }) {
                BadgedBox(badge = { if (unread > 0) Badge { Text(Jalali.digits(unread)) } }) {
                    Icon(Icons.Filled.Notifications, contentDescription = tr("اطلاعیه‌ها", "Announcements"), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            IconButton(onClick = onProfile, modifier = Modifier.size(48.dp)) {
                Box(
                    Modifier.size(36.dp).clip(CircleShape).background(MaterialTheme.colorScheme.tertiaryContainer),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        initials,
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.ExtraBold),
                        color = MaterialTheme.colorScheme.onTertiaryContainer,
                    )
                }
            }
        }

        // Hero: date, greeting and today's summary.
        val status = d?.let { HomeRules.dayStatus(now, it.timetable) }
        val pending = d?.let { data -> allHomework(data).filter { !isDone(it, data) } }.orEmpty()
        val dueTonight = pending.count { dueDays(it, today) <= 0 }
        Column(Modifier.fillMaxWidth().padding(start = 4.dp, end = 4.dp, top = 8.dp, bottom = 20.dp)) {
            Text(
                "${Jalali.longDate(today)} • ${Jalali.schoolWeekLabel(today)}",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                tr("${greeting(now.hour)}، $firstName", "${greeting(now.hour)}, $firstName"),
                style = MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.ExtraBold),
                color = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.padding(top = 2.dp),
            )
            if (status != null) {
                val summary = when (status.phase) {
                    Phase.WEEKEND -> tr("امروز کلاسی ندارید", "No classes today")
                    Phase.AFTER -> tr("کلاس‌های امروز تمام شد", "Today's classes are over")
                    else -> tr("${Jalali.digits(HomeRules.lessonSlots(status.dayIdx, d.timetable).size)} کلاس امروز", "${Jalali.digits(HomeRules.lessonSlots(status.dayIdx, d.timetable).size)} classes today")
                }
                Row(Modifier.padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(summary, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (dueTonight > 0) {
                        Text(" • ", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            tr("${Jalali.digits(dueTonight)} تکلیف تا امشب", "${Jalali.digits(dueTonight)} homework due tonight"),
                            style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold, textDecoration = TextDecoration.Underline),
                            color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.clickable { onOpen(Route.HOMEWORK) },
                        )
                    }
                }
            }
        }

        if (d == null || status == null) {
            Box(Modifier.fillMaxWidth().padding(top = 24.dp), contentAlignment = Alignment.Center) {
                ExpressiveLoader(Modifier.size(48.dp))
            }
            return@Column
        }

        Box(Modifier.staggeredEnter(0)) {
            NowCard(status, d.timetable, classCode, dark, onLesson = { day, slot -> lessonTarget = day to slot }, onOpen = { onOpen(Route.SCHEDULE) })
        }

        val isSchoolDay = status.phase != Phase.WEEKEND
        val dayIdx = if (isSchoolDay) status.dayIdx else status.nextSchoolDay
        Box(Modifier.staggeredEnter(1)) {
            DayStrip(
                dayIdx = dayIdx,
                timetable = d.timetable,
                minutes = HomeRules.minutesNow(now),
                preview = !isSchoolDay,
                dark = dark,
                onAll = { onOpen(Route.SCHEDULE) },
                onLesson = { day, slot -> lessonTarget = day to slot },
            )
        }

        Box(Modifier.staggeredEnter(2)) {
            QuickActions(onOpen)
        }

        Box(Modifier.staggeredEnter(3)) {
            HomeworkDue(
                pending = pending.take(3),
                progress = d.progress,
                dark = dark,
                today = today,
                onToggle = { hw, value -> toggleHomework(session, context, scope, hw, value, d) { reloadKey++ } },
                onOpenHomework = { onOpen(Route.HOMEWORK) },
                onOpenItem = { onOpen(Route.HOMEWORK) },
            )
        }

        val todayIso = today.toString()
        val studyMinutesOn = { iso: String -> d.sessions.filter { it.date == iso }.sumOf { it.minutes } }
        val nowMinutes = HomeRules.minutesNow(now)
        val doneIds = d.sessions.map { it.id }.toSet()
        val schoolDay = Jalali.schoolDayIndex(today)
        val nextPlanned = d.plan
            .filter { schoolDay in it.days }
            .sortedBy { LocalStudy.minutesOf(it.start) }
            .firstOrNull { !doneIds.contains(LocalStudy.entryId(it.id, todayIso)) && LocalStudy.minutesOf(it.start) + it.minutes > nowMinutes }
        Box(Modifier.staggeredEnter(4)) {
            Bento(
                gradeCount = d.gradeCount,
                attendance = HomeStats.attendance(today, d.attendance),
                studyToday = studyMinutesOn(todayIso),
                studyWeek = (6 downTo 0).map { studyMinutesOn(today.minusDays(it.toLong()).toString()) },
                goal = d.goal,
                hasPlan = d.plan.isNotEmpty(),
                today = today,
                nextPlanned = nextPlanned,
                onOpen = onOpen,
            )
        }

        Column(Modifier.fillMaxWidth().padding(top = 16.dp)) {
            PointsCard(d.points, onOpen = { onOpen(Route.POINTS) })
        }

        d.announcements.firstOrNull()?.let { latest ->
            LatestAnnouncement(latest, AnnouncementReads.isUnread(latest, d.reads), today, onOpen = { onOpen(Route.ANNOUNCEMENTS) })
        }

        lessonTarget?.let { (day, slot) ->
            val lesson = slot.lesson
            if (lesson != null) {
                LessonSheet(
                    dayIdx = day,
                    slot = slot,
                    room = roomOf(lesson.subjectId, classCode),
                    related = (d.official + d.personal).filter { it.subjectId == lesson.subjectId && !isDone(it, d) },
                    onHomework = { lessonTarget = null; onOpen(Route.HOMEWORK) },
                    onDismiss = { lessonTarget = null },
                )
            }
        }

        Spacer(Modifier.height(16.dp))
    }
    }
}

/* ---------------- Homework helpers (official + personal) ---------------- */

private fun allHomework(d: HomeData): List<Homework> =
    (d.official + d.personal).sortedBy { it.dueAt.toInstant() }

private fun isDone(hw: Homework, d: HomeData): Boolean =
    if (hw.personal) hw.id in d.personalDone else d.progress[hw.id]?.done == true

private fun dueDays(hw: Homework, today: LocalDate): Long {
    val due = hw.dueAt.atZoneSameInstant(ZoneId.of("Asia/Tehran")).toLocalDate()
    return java.time.temporal.ChronoUnit.DAYS.between(today, due)
}

/** Marks a homework item done or not. Official items save to Supabase; personal reminders stay on this device. */
private fun toggleHomework(
    session: AuthSession,
    context: Context,
    scope: kotlinx.coroutines.CoroutineScope,
    hw: Homework,
    value: Boolean,
    d: HomeData,
    onDone: () -> Unit,
) {
    if (hw.personal) {
        PersonalReminders.setDone(context, hw.id, value)
        onDone()
        return
    }
    val current = d.progress[hw.id] ?: HomeworkProgress(false, null, "", emptyList())
    val next = current.copy(done = value, doneAt = if (value) Instant.now().toString() else null)
    scope.launch {
        withContext(Dispatchers.IO) { runCatching { SupabaseApi.saveProgress(session, hw.id, next) } }
        onDone()
    }
}

/* ---------------- Now card (current class) ---------------- */

@Composable
private fun NowCard(status: DayStatus, timetable: List<List<TimetableSlot>>, classCode: String, dark: Boolean, onLesson: (Int, DaySlot) -> Unit, onOpen: () -> Unit) {
    val focus: DaySlot?
    val overline: String
    val overIcon: ImageVector
    var live = false
    var focusDay = status.dayIdx
    when (status.phase) {
        Phase.LESSON -> {
            focus = status.current
            overline = tr("در حال برگزاری • ${status.current?.label.orEmpty()}", "In session • ${status.current?.label.orEmpty()}")
            overIcon = Icons.Filled.Schedule
            live = true
        }
        Phase.BREAK -> {
            focus = status.next
            overline = tr("${status.current?.label.orEmpty()} • ${Jalali.digits(status.remaining)} دقیقه تا کلاس بعد", "${status.current?.label.orEmpty()} • ${Jalali.digits(status.remaining)} min until the next class")
            overIcon = Icons.Filled.Coffee
        }
        Phase.BEFORE -> {
            focus = status.next
            overline = tr("کلاس اول ${Jalali.digits(status.untilNext)} دقیقه دیگر", "First class in ${Jalali.digits(status.untilNext)} min")
            overIcon = Icons.Filled.WbSunny
        }
        Phase.AFTER, Phase.WEEKEND -> {
            focusDay = status.nextSchoolDay
            focus = HomeRules.lessonSlots(focusDay, timetable).firstOrNull()
            overline = if (status.phase == Phase.AFTER) {
                tr("کلاس‌های امروز تمام شد • ${Jalali.WEEKDAYS[focusDay]}", "Today's classes are over • ${Jalali.WEEKDAYS[focusDay]}")
            } else {
                tr("آخر هفته • کلاس بعدی ${Jalali.WEEKDAYS[focusDay]}", "Weekend • next class on ${Jalali.WEEKDAYS[focusDay]}")
            }
            overIcon = Icons.Filled.NightsStay
        }
    }
    val lesson = focus?.lesson ?: return
    val subjectId = lesson.subjectId
    val palette = subjectPalette(Subjects.color(subjectId), dark)
    val onC = palette.onContainer
    val next = if (status.phase == Phase.LESSON) status.next else null

    Column(
        Modifier
            .fillMaxWidth()
            .padding(bottom = 16.dp)
            .clip(RoundedCornerShape(32.dp))
            .background(palette.container),
    ) {
        val pressSource = remember { MutableInteractionSource() }
        Box(
            Modifier
                .fillMaxWidth()
                .pressScale(pressSource)
                .clickable(interactionSource = pressSource, indication = null) { focus?.let { onLesson(focusDay, it) } },
        ) {
            // Decorative cookie behind the icon, top end.
            // `.now-shape`: 168 px cookie, inset-inline-end -36, top -30, behind the text (z-index -1).
            // Cookie hangs 36 dp past the end edge and 30 dp above the top (web `.now-shape`).
            // Alignment.TopEnd mirrors in RTL, so the overhang direction follows the layout direction.
            val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
            val dx = with(LocalDensity.current) { (if (rtl) -36.dp else 36.dp).toPx() }
            val dy = with(LocalDensity.current) { (-30).dp.toPx() }
            Box(Modifier.matchParentSize(), contentAlignment = Alignment.TopEnd) {
                Box(Modifier.graphicsLayer { translationX = dx; translationY = dy }) {
                    ExpressiveShape(ShapeKind.COOKIE9, 168.dp, onC.copy(alpha = 0.09f)) {
                        Icon(subjectIcon(subjectId), contentDescription = null, tint = onC.copy(alpha = 0.55f), modifier = Modifier.size(64.dp))
                    }
                }
            }
            Column(Modifier.fillMaxWidth().padding(20.dp)) {
                Row(
                    Modifier.clip(RoundedCornerShape(50)).background(onC.copy(alpha = 0.10f)).padding(horizontal = 12.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (live) {
                        Box(Modifier.size(8.dp).clip(CircleShape).background(palette.accent))
                        Spacer(Modifier.width(8.dp))
                    } else {
                        Icon(overIcon, contentDescription = null, tint = onC, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(8.dp))
                    }
                    Text(overline, style = MaterialTheme.typography.labelMedium, color = onC)
                }
                Spacer(Modifier.height(12.dp))
                Text(Subjects.name(subjectId), style = MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.ExtraBold), color = onC)
                if (lesson.topic.isNotBlank()) {
                    Text(lesson.topic, style = MaterialTheme.typography.bodyLarge, color = onC.copy(alpha = 0.88f))
                }
                val teacher = lesson.teacher ?: Subjects.teacher(subjectId)
                val meta = listOf(teacher, roomOf(subjectId, classCode)).filter { it.isNotBlank() }.joinToString(" • ")
                if (meta.isNotBlank()) {
                    Text(meta, style = MaterialTheme.typography.labelLarge, color = onC.copy(alpha = 0.78f), modifier = Modifier.padding(top = 2.dp))
                }
                if (live && focus != null) {
                    Spacer(Modifier.height(20.dp))
                    val animStatus = animatedProgress(status.progress)
                    LinearProgressIndicator(
                        progress = { animStatus },
                        modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(50)),
                        color = palette.accent,
                        trackColor = onC.copy(alpha = 0.18f),
                    )
                    Row(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(Jalali.clock(focus.start), style = MaterialTheme.typography.labelMedium, color = onC.copy(alpha = 0.9f))
                        Text(tr("${Jalali.digits(status.remaining)} دقیقه مانده", "${Jalali.digits(status.remaining)} min left"), style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.ExtraBold), color = onC)
                        Text(Jalali.clock(focus.end), style = MaterialTheme.typography.labelMedium, color = onC.copy(alpha = 0.9f))
                    }
                } else if (focus != null) {
                    Spacer(Modifier.height(16.dp))
                    Text(
                        tr("${Jalali.clock(focus.start)} تا ${Jalali.clock(focus.end)}", "${Jalali.clock(focus.start)} to ${Jalali.clock(focus.end)}"),
                        style = MaterialTheme.typography.titleSmall,
                        color = onC,
                        modifier = Modifier.clip(RoundedCornerShape(50)).background(onC.copy(alpha = 0.10f)).padding(horizontal = 14.dp, vertical = 6.dp),
                    )
                }
            }
        }

        if (next?.lesson != null) {
            NextRow(next, dark, classCode, onClick = { onLesson(status.dayIdx, next) })
        } else if (status.phase == Phase.LESSON) {
            Row(
                Modifier.padding(start = 8.dp, end = 8.dp, bottom = 8.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .background(onC.copy(alpha = 0.08f))
                    .clickable(onClick = onOpen)
                    .padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(tr("آخرین کلاس امروز", "Last class today"), style = MaterialTheme.typography.titleSmall, color = onC, modifier = Modifier.weight(1f))
                Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = null, tint = onC)
            }
        }
    }
}

@Composable
private fun NextRow(slot: DaySlot, dark: Boolean, classCode: String, onClick: () -> Unit) {
    val lesson = slot.lesson ?: return
    val id = lesson.subjectId
    val palette = subjectPalette(Subjects.color(id), dark)
    val onC = palette.onContainer
    Row(
        Modifier
            .fillMaxWidth()
            .padding(start = 8.dp, end = 8.dp, bottom = 8.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.22f))
            .clickable(onClick = onClick)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            tr("بعدی", "Next"),
            style = MaterialTheme.typography.labelMedium,
            color = onC,
            modifier = Modifier.clip(RoundedCornerShape(8.dp)).background(onC.copy(alpha = 0.12f)).padding(horizontal = 8.dp, vertical = 2.dp),
        )
        Spacer(Modifier.width(12.dp))
        SubjectTile(id, 32.dp, dark)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(Subjects.name(id), style = MaterialTheme.typography.titleSmall, color = onC, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                "${Jalali.clock(slot.start)} • ${roomOf(id, classCode)}",
                style = MaterialTheme.typography.bodySmall,
                color = onC.copy(alpha = 0.8f),
            )
        }
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = null, tint = onC)
    }
}

/* ---------------- Day strip (today's lessons, `.day-strip`) ---------------- */

@Composable
private fun DayStrip(
    dayIdx: Int,
    timetable: List<List<TimetableSlot>>,
    minutes: Int,
    preview: Boolean,
    dark: Boolean,
    onAll: () -> Unit,
    onLesson: (Int, DaySlot) -> Unit,
) {
    val lessons = HomeRules.lessonSlots(dayIdx, timetable)
    SectionHead(
        title = if (preview) tr("برنامهٔ ${Jalali.WEEKDAYS[dayIdx]}", "Schedule for ${Jalali.WEEKDAYS[dayIdx]}") else tr("امروز", "Today"),
        action = tr("برنامهٔ هفته", "Week schedule"),
        onAction = onAll,
    )
    if (lessons.isEmpty()) {
        Text(tr("برنامه‌ای ثبت نشده است.", "No schedule has been added."), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(vertical = 8.dp))
        return
    }
    Row(Modifier.fillMaxWidth().height(68.dp), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        lessons.forEachIndexed { i, slot ->
            val id = slot.lesson?.subjectId ?: return@forEachIndexed
            val done = !preview && minutes >= slot.end
            val current = !preview && minutes >= slot.start && minutes < slot.end
            val palette = subjectPalette(Subjects.color(id), dark)
            val first = i == 0
            val last = i == lessons.lastIndex
            // `.ds-item:first-child` / `:last-child` round the outer side to 20; the others use 8.
            val shape = when {
                current -> RoundedCornerShape(20.dp)
                first && last -> RoundedCornerShape(20.dp)
                first -> RoundedCornerShape(topStart = 20.dp, bottomStart = 20.dp, topEnd = 8.dp, bottomEnd = 8.dp)
                last -> RoundedCornerShape(topEnd = 20.dp, bottomEnd = 20.dp, topStart = 8.dp, bottomStart = 8.dp)
                else -> RoundedCornerShape(8.dp)
            }
            val bg = when {
                current -> palette.container
                done -> MaterialTheme.colorScheme.surfaceContainerLow
                else -> MaterialTheme.colorScheme.surfaceContainer
            }
            val fg = when {
                current -> palette.onContainer
                done -> MaterialTheme.colorScheme.onSurfaceVariant
                else -> MaterialTheme.colorScheme.onSurface
            }
            Box(
                Modifier
                    .weight(if (current) 2.3f else 1f)
                    .fillMaxHeight()
                    .clip(shape)
                    .background(bg)
                    .clickable { onLesson(dayIdx, slot) }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            ) {
                Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center) {
                    Text(Jalali.clock(slot.start), style = MaterialTheme.typography.labelMedium, color = fg.copy(alpha = 0.8f))
                    Text(
                        if (current) Subjects.name(id) else Subjects.short(id),
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = fg,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                if (done) {
                    Icon(
                        Icons.Filled.Check,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.tertiary,
                        modifier = Modifier.align(Alignment.TopEnd).padding(8.dp).size(16.dp),
                    )
                }
            }
        }
    }
}

/* ---------------- Quick actions (`.quick-actions`: 3 columns, gap 8) ---------------- */

private enum class Tone { PRIMARY, TERTIARY, SECONDARY, WARNING }

private data class QuickAction(val label: String, val route: String, val icon: ImageVector, val shape: ShapeKind, val tone: Tone)

private val quickActions get() = listOf(
    QuickAction(tr("کارنامه", "Report card"), Route.GRADES, Icons.Filled.School, ShapeKind.COOKIE9, Tone.PRIMARY),
    QuickAction(tr("حضور و غیاب", "Attendance"), Route.ATTENDANCE, Icons.Filled.EventAvailable, ShapeKind.CLOVER, Tone.TERTIARY),
    QuickAction(tr("برنامهٔ مطالعه", "Study plan"), Route.PLAN, Icons.Filled.Checklist, ShapeKind.SUNNY, Tone.SECONDARY),
    QuickAction(tr("اطلاعیه‌ها", "Announcements"), Route.ANNOUNCEMENTS, Icons.Filled.Campaign, ShapeKind.BURST, Tone.WARNING),
    QuickAction(tr("برنامه امتحانی", "Exam schedule"), Route.EXAMS, Icons.Filled.DateRange, ShapeKind.COOKIE12, Tone.PRIMARY),
    QuickAction(tr("درخواست‌ها", "Requests"), Route.REQUESTS, Icons.Filled.Assignment, ShapeKind.CLOVER, Tone.SECONDARY),
)

@Composable
private fun QuickActions(onOpen: (String) -> Unit) {
    val extras = LocalHamColors.current
    val scheme = MaterialTheme.colorScheme
    Column(Modifier.fillMaxWidth().padding(top = 24.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        quickActions.chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { a ->
                    val (bg, fg) = when (a.tone) {
                        Tone.PRIMARY -> scheme.primaryContainer to scheme.onPrimaryContainer
                        Tone.TERTIARY -> scheme.tertiaryContainer to scheme.onTertiaryContainer
                        Tone.SECONDARY -> scheme.secondaryContainer to scheme.onSecondaryContainer
                        Tone.WARNING -> extras.warningContainer to extras.onWarningContainer
                    }
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).clickable { onOpen(a.route) }.padding(vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        ExpressiveShape(a.shape, 64.dp, bg) {
                            Icon(a.icon, contentDescription = null, tint = fg, modifier = Modifier.size(28.dp))
                        }
                        Text(
                            a.label,
                            style = MaterialTheme.typography.labelMedium.copy(fontSize = 13.sp, lineHeight = 16.sp),
                            color = scheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}

/* ---------------- Homework due (`.section-head` + `.list-group` of `.list-item`) ---------------- */

@Composable
private fun HomeworkDue(
    pending: List<Homework>,
    progress: Map<String, HomeworkProgress>,
    dark: Boolean,
    today: LocalDate,
    onToggle: (Homework, Boolean) -> Unit,
    onOpenHomework: () -> Unit,
    onOpenItem: () -> Unit,
) {
    val scheme = MaterialTheme.colorScheme
    SectionHead(title = tr("تکالیف نزدیک", "Upcoming homework"), action = tr("همهٔ تکالیف", "All homework"), onAction = onOpenHomework)
    if (pending.isEmpty()) {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(scheme.surfaceContainer).padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            ExpressiveShape(ShapeKind.SUNNY, 48.dp, scheme.tertiaryContainer) {
                Icon(Icons.Filled.Check, contentDescription = null, tint = scheme.onTertiaryContainer, modifier = Modifier.size(22.dp))
            }
            Column {
                Text(tr("همهٔ تکالیف انجام شده", "All homework is done"), style = MaterialTheme.typography.titleSmall, color = scheme.onSurface)
                Text(tr("آفرین! تکلیف تازه‌ای که اضافه شود اینجا نمایش داده می‌شود.", "Well done! New homework will appear here."), style = MaterialTheme.typography.bodyMedium, color = scheme.onSurfaceVariant)
            }
        }
        return
    }
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(2.dp)) {
        pending.forEachIndexed { i, hw ->
            // `.list-group > :first-child` / `:last-child` round the outer corners to 20; the rest use 4.
            val outer = 20.dp
            val inner = 4.dp
            val shape = when {
                pending.size == 1 -> RoundedCornerShape(outer)
                i == 0 -> RoundedCornerShape(topStart = outer, topEnd = outer, bottomStart = inner, bottomEnd = inner)
                i == pending.lastIndex -> RoundedCornerShape(topStart = inner, topEnd = inner, bottomStart = outer, bottomEnd = outer)
                else -> RoundedCornerShape(inner)
            }
            val palette = subjectPalette(Subjects.color(hw.subjectId), dark)
            val days = dueDays(hw, today)
            val due = hw.dueAt.atZoneSameInstant(ZoneId.of("Asia/Tehran"))
            val urgent = days <= 0
            Row(
                Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(scheme.surfaceContainer)
                    .pressClickable(onClick = onOpenItem)
                    .heightIn(min = 64.dp)
                    .padding(start = 4.dp, end = 16.dp, top = 12.dp, bottom = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                CompleteCheck(checked = false, accent = palette.accent, label = tr("انجام شد: ${hw.title}", "Done: ${hw.title}")) { onToggle(hw, true) }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        Subjects.short(hw.subjectId) + if (hw.personal) tr(" • یادآور شخصی", " • Personal reminder") else "",
                        style = MaterialTheme.typography.labelMedium,
                        color = palette.accent,
                    )
                    Text(
                        hw.title,
                        style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium),
                        color = scheme.onSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        Jalali.relativeDay(today.plusDays(days), today),
                        style = MaterialTheme.typography.labelLarge,
                        color = if (urgent) scheme.error else scheme.onSurface,
                    )
                    Text(
                        Jalali.clock(due.hour * 60 + due.minute),
                        style = MaterialTheme.typography.labelSmall,
                        color = scheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

/* ---------------- Bento (`.bento`: 2 columns, gap 8, margin-top 24) ---------------- */

@Composable
private fun Bento(
    gradeCount: Int,
    attendance: AttendanceSummary,
    studyToday: Int,
    studyWeek: List<Int>,
    goal: Int?,
    hasPlan: Boolean,
    nextPlanned: StudyPlanItem?,
    today: LocalDate,
    onOpen: (String) -> Unit,
) {
    val scheme = MaterialTheme.colorScheme
    val pct = (attendance.rate * 100).toInt()

    Column(Modifier.fillMaxWidth().padding(top = 24.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            // Grades: count in a cookie (`.grade-shape`, centred).
            BentoTile(Modifier.weight(1f), onClick = { onOpen(Route.GRADES) }) {
                Text(tr("نمره‌ها", "Grades"), style = MaterialTheme.typography.labelLarge, color = scheme.onSurfaceVariant)
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    ExpressiveShape(ShapeKind.COOKIE12, 84.dp, scheme.primary) {
                        Text(Jalali.digits(animatedInt(gradeCount)), style = MaterialTheme.typography.headlineSmall.copy(fontSize = 22.sp, lineHeight = 32.sp, fontWeight = FontWeight.ExtraBold), color = scheme.onPrimary)
                    }
                }
                Text(
                    tr("$gradeCount نمرهٔ ثبت‌شده • کارنامه هنوز ثبت نشده", "$gradeCount recorded grades • report card not added yet").fa(),
                    style = MaterialTheme.typography.labelMedium,
                    color = scheme.onSurfaceVariant,
                )
            }
            // Attendance: ring with the rate (`.att-num` with a small ٪).
            BentoTile(Modifier.weight(1f), onClick = { onOpen(Route.ATTENDANCE) }) {
                Text(tr("حضور در کلاس", "Class attendance"), style = MaterialTheme.typography.labelLarge, color = scheme.onSurfaceVariant)
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    ProgressRing(
                        value = attendance.rate,
                        size = 84.dp,
                        stroke = 8.dp,
                        color = scheme.tertiary,
                        track = scheme.tertiary.copy(alpha = 0.22f),
                    ) {
                        Row(verticalAlignment = Alignment.Bottom) {
                            Text(Jalali.digits(animatedInt(pct)), style = MaterialTheme.typography.headlineSmall.copy(fontSize = 22.sp, lineHeight = 32.sp, fontWeight = FontWeight.ExtraBold), color = scheme.onSurface)
                            Text(tr("٪", "%"), style = MaterialTheme.typography.labelLarge.copy(fontSize = 13.2.sp, lineHeight = 20.sp), color = scheme.onSurface, modifier = Modifier.padding(bottom = 2.dp))
                        }
                    }
                }
                val extra = buildList {
                    if (attendance.lateDays > 0) add(tr("${Jalali.digits(attendance.lateDays)} تأخیر", "${Jalali.digits(attendance.lateDays)} late"))
                    if (attendance.excusedDays > 0) add(tr("${Jalali.digits(attendance.excusedDays)} غیبت موجه", "${Jalali.digits(attendance.excusedDays)} excused absences"))
                }
                Text(
                    tr("${Jalali.digits(attendance.presentDays)} از ${Jalali.digits(attendance.totalDays)} روز", "${Jalali.digits(attendance.presentDays)} of ${Jalali.digits(attendance.totalDays)} days") +
                        extra.joinToString("") { " • $it" },
                    style = MaterialTheme.typography.labelMedium,
                    color = scheme.onSurfaceVariant,
                )
            }
        }

        // Study: today's minutes from the device log, next planned session, goal, and a 7-day spark (`.tile-study`).
        BentoTile(Modifier.fillMaxWidth(), onClick = { onOpen(Route.PLAN) }) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Bottom) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(tr("مطالعهٔ امروز", "Today's study"), style = MaterialTheme.typography.labelLarge, color = scheme.onSurfaceVariant)
                    Row(verticalAlignment = Alignment.Bottom) {
                        Text(Jalali.digits(animatedInt(studyToday)), style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.ExtraBold), color = scheme.onSurface)
                        Spacer(Modifier.width(4.dp))
                        Text(
                            if (goal != null) tr("از ${Jalali.digits(goal)} دقیقه", "of ${Jalali.digits(goal)} min") else tr("دقیقه", "min"),
                            style = MaterialTheme.typography.labelLarge,
                            color = scheme.onSurfaceVariant,
                        )
                    }
                    val subLine = when {
                        nextPlanned != null -> tr("بعدی: ${Subjects.short(nextPlanned.subjectId)} • ساعت ${Jalali.clock(LocalStudy.minutesOf(nextPlanned.start))}", "Next: ${Subjects.short(nextPlanned.subjectId)} • at ${Jalali.clock(LocalStudy.minutesOf(nextPlanned.start))}")
                        goal != null && studyToday >= goal -> tr("هدف امروز کامل شد", "Today's goal is complete")
                        goal != null -> tr("${Jalali.digits(goal - studyToday)} دقیقه تا هدف روزانه", "${Jalali.digits(goal - studyToday)} min to daily goal")
                        !hasPlan -> tr("برنامهٔ مطالعه‌تان را بچینید", "Set up your study plan")
                        else -> tr("برای امروز جلسه‌ای نمانده", "No sessions left for today")
                    }
                    Text(subLine, style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)
                }
                Spark(studyWeek, goal, today, scheme)
            }
        }

        // Report: label and muted call to action in one row (`.tile-report`).
        BentoTile(Modifier.fillMaxWidth(), onClick = { onOpen(Route.STUDY) }) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Text(tr("گزارش مطالعه", "Study report"), style = MaterialTheme.typography.labelLarge, color = scheme.onSurfaceVariant)
                Text(tr("گزارش مطالعهٔ امروز را ارسال کنید", "Submit today's study report"), style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun BentoTile(modifier: Modifier, onClick: () -> Unit, content: @Composable () -> Unit) {
    val source = remember { MutableInteractionSource() }
    Column(
        modifier
            .fillMaxHeight()
            .pressScale(source)
            .clip(RoundedCornerShape(28.dp))
            .background(MaterialTheme.colorScheme.surfaceContainer)
            .clickable(interactionSource = source, indication = LocalIndication.current, onClick = onClick)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        horizontalAlignment = Alignment.Start,
    ) { content() }
}

/** `.spark`: seven 10 px bars (gap 6, height 72). Today is the primary colour; the rest are secondary-container. */
@Composable
private fun Spark(minutes: List<Int>, goal: Int?, today: LocalDate, scheme: androidx.compose.material3.ColorScheme) {
    val maxValue = maxOf(goal ?: 0, minutes.maxOrNull() ?: 0, 60)
    val labels = (6 downTo 0).map { back ->
        Jalali.WEEKDAYS[Jalali.schoolDayIndex(today.minusDays(back.toLong()))].take(2)
    }
    Row(Modifier.height(72.dp).padding(start = 8.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        minutes.forEachIndexed { i, m ->
            val fraction = (m.toFloat() / maxValue).coerceIn(0.1f, 1f)
            val animFraction = animatedFraction(fraction)
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Box(Modifier.height(52.dp), contentAlignment = Alignment.BottomCenter) {
                    Box(
                        Modifier
                            .width(10.dp)
                            .height(52.dp * animFraction)
                            .clip(RoundedCornerShape(5.dp))
                            .background(if (i == minutes.lastIndex) scheme.primary else scheme.secondaryContainer),
                    )
                }
                Text(labels[i], style = MaterialTheme.typography.labelSmall, color = scheme.onSurfaceVariant, modifier = Modifier.height(16.dp))
            }
        }
    }
}

/* ---------------- Points (`.card.card-low.points-card`) ---------------- */

@Composable
private fun PointsCard(points: List<PointRow>, onOpen: () -> Unit) {
    val scheme = MaterialTheme.colorScheme
    val extras = LocalHamColors.current
    val total = points.sumOf { it.delta }
    val recent = points.sortedByDescending { it.givenOn }.take(3)
    SectionHead(title = tr("امتیازات", "Points"), action = tr("همه", "All"), onAction = onOpen)
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(scheme.surfaceContainerLow).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).clickable(onClick = onOpen).padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // `.pc-total`: 64 × 56, radius 16, 25.6 sp; success or error container by sign.
            Box(
                Modifier
                    .defaultMinSize(minWidth = 64.dp)
                    .height(56.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(if (total >= 0) extras.successContainer else scheme.errorContainer)
                    .padding(horizontal = 10.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    signed(total),
                    style = MaterialTheme.typography.headlineMedium.copy(fontSize = 25.6.sp, fontWeight = FontWeight.ExtraBold),
                    color = if (total >= 0) extras.onSuccessContainer else scheme.onErrorContainer,
                )
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(tr("امتیاز این نیمسال", "Points this semester"), style = MaterialTheme.typography.titleSmall, color = scheme.onSurface)
                Text(tr("${Jalali.digits(points.size)} ثبت", "${Jalali.digits(points.size)} recorded"), style = MaterialTheme.typography.bodySmall, color = scheme.onSurfaceVariant)
            }
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = null, tint = scheme.onSurfaceVariant, modifier = Modifier.size(20.dp))
        }
        if (recent.isEmpty()) {
            Text(tr("هنوز امتیازی ثبت نشده است.", "No points recorded yet."), style = MaterialTheme.typography.bodyMedium, color = scheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 12.dp))
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                recent.forEachIndexed { i, p ->
                    val shape = when {
                        recent.size == 1 -> RoundedCornerShape(12.dp)
                        i == 0 -> RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp)
                        i == recent.lastIndex -> RoundedCornerShape(bottomStart = 12.dp, bottomEnd = 12.dp)
                        else -> RoundedCornerShape(0.dp)
                    }
                    Row(
                        Modifier.fillMaxWidth().clip(shape).background(scheme.surfaceContainer).padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(p.reason, style = MaterialTheme.typography.bodyMedium, color = scheme.onSurface, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(
                            signed(p.delta),
                            style = MaterialTheme.typography.labelLarge,
                            color = if (p.delta >= 0) extras.success else scheme.error,
                        )
                    }
                }
            }
        }
    }
}

/* ---------------- Latest announcement (`.ann-card`) ---------------- */

@Composable
private fun LatestAnnouncement(a: Announcement, unread: Boolean, today: LocalDate, onOpen: () -> Unit) {
    val scheme = MaterialTheme.colorScheme
    SectionHead(title = tr("اطلاعیهٔ مدرسه", "School announcement"), action = tr("همه", "All"), onAction = onOpen)
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(scheme.tertiaryContainer)
            .pressClickable(onClick = onOpen)
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            // `.tag.tag-tertiary` inside the card: 24 px high, radius 8, 12% on-container wash.
            Row(
                Modifier
                    .height(24.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(scheme.onTertiaryContainer.copy(alpha = 0.12f))
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(Icons.Filled.Campaign, contentDescription = null, tint = scheme.onTertiaryContainer, modifier = Modifier.size(14.dp))
                Text(a.tag, style = MaterialTheme.typography.labelMedium, color = scheme.onTertiaryContainer)
            }
            if (unread) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box(Modifier.size(6.dp).clip(CircleShape).background(scheme.onTertiaryContainer))
                    Text(tr("تازه", "New"), style = MaterialTheme.typography.labelMedium, color = scheme.onTertiaryContainer)
                }
            }
        }
        Text(
            a.title,
            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight(750)),
            color = scheme.onTertiaryContainer,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            a.summary,
            style = MaterialTheme.typography.bodyMedium,
            color = scheme.onTertiaryContainer.copy(alpha = 0.88f),
            maxLines = 3,
            overflow = TextOverflow.Ellipsis,
        )
        val event = a.eventDate
        if (event != null) {
            val (_, month, day) = Jalali.parts(event)
            Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                // `.ann-date`: 56 × 60, radius 16, 10% on-container wash.
                Column(
                    Modifier.size(width = 56.dp, height = 60.dp).clip(RoundedCornerShape(16.dp)).background(scheme.onTertiaryContainer.copy(alpha = 0.10f)),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                ) {
                    Text(Jalali.WEEKDAYS[Jalali.schoolDayIndex(event)], style = MaterialTheme.typography.labelSmall, color = scheme.onTertiaryContainer)
                    Text(Jalali.digits(day), style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.ExtraBold), color = scheme.onTertiaryContainer)
                }
                Text(
                    "${Jalali.relativeDay(event, today)} • ${a.author}",
                    style = MaterialTheme.typography.labelLarge,
                    color = scheme.onTertiaryContainer,
                )
            }
        }
    }
}
