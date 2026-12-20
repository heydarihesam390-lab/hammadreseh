package ir.hammadreseh.nativeapp

import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import java.util.Locale

/*
 * Logic for the student home screen, ported from the web app's `selectors.ts` (dayStatus, daySlots),
 * `format.ts` (greeting, Persian dates) and `mock.ts` (school year, attendance history).
 * Pure functions where possible, so the rules are easy to check.
 */

/** A slot of one school day: a lesson (or half of a split lesson) or the break before one. */
data class DaySlot(
    val id: String,
    val isBreak: Boolean,
    val start: Int,
    val end: Int,
    val lesson: TimetableLesson?,
    val label: String,
    val half: Int,
)

enum class Phase { LESSON, BREAK, BEFORE, AFTER, WEEKEND }

data class DayStatus(
    val phase: Phase,
    val dayIdx: Int,
    val nextSchoolDay: Int,
    val current: DaySlot? = null,
    val next: DaySlot? = null,
    val progress: Float = 0f,
    val remaining: Int = 0,
    val untilNext: Int = 0,
)

object HomeRules {
    const val SCHOOL_DAYS = 5
    private val tehran: ZoneId = ZoneId.of("Asia/Tehran")
    private val BREAK_LABEL get() = tr("زنگ تفریح", "Break")

    fun tehranNow(): ZonedDateTime = ZonedDateTime.now(tehran)

    fun minutesOf(hhmm: Int): Int = hhmm

    /** Minutes after midnight of a `now`, Tehran time. */
    fun minutesNow(now: ZonedDateTime): Int = now.hour * 60 + now.minute

    /**
     * Slots of one school day, from the bell schedule and the class timetable. A bell with no lesson
     * ends the list (as on the web). A gap between two bells is the break.
     */
    fun daySlots(dayIdx: Int, timetable: List<List<TimetableSlot>>): List<DaySlot> {
        val periods = timetable.getOrNull(dayIdx) ?: return emptyList()
        val out = mutableListOf<DaySlot>()
        var prevEnd: Int? = null
        for (b in Bells.forDay(dayIdx)) {
            val slot = periods.getOrNull(b.period - 1) ?: break
            if (prevEnd != null && b.start > prevEnd) {
                out += DaySlot("brk${b.period}", true, prevEnd, b.start, null, BREAK_LABEL, 0)
            }
            if (slot.isSplit) {
                val mid = Bells.splitMid(b)
                out += DaySlot("${b.period}a", false, b.start, mid, slot.halves[0], tr("نیم‌زنگ اول", "First half-period"), 1)
                out += DaySlot("${b.period}b", false, mid, b.end, slot.halves[1], tr("نیم‌زنگ دوم", "Second half-period"), 2)
            } else {
                out += DaySlot("${b.period}", false, b.start, b.end, slot.halves[0], tr("زنگ ${ORDINALS.getOrElse(b.period - 1) { "${b.period}" }}", "Period ${ORDINALS.getOrElse(b.period - 1) { "${b.period}" }}"), 0)
            }
            prevEnd = b.end
        }
        return out
    }

    /** Lesson slots only (what the day strip and "classes today" count). */
    fun lessonSlots(dayIdx: Int, timetable: List<List<TimetableSlot>>): List<DaySlot> =
        daySlots(dayIdx, timetable).filter { !it.isBreak }

    fun nextSchoolDay(dayIdx: Int): Int {
        for (k in 1..7) {
            val idx = (dayIdx + k) % 7
            if (idx < SCHOOL_DAYS) return idx
        }
        return 0
    }

    /** The phase of the school day right now. Mirrors `dayStatus` in the web app. */
    fun dayStatus(now: ZonedDateTime, timetable: List<List<TimetableSlot>>): DayStatus {
        val dayIdx = Bells.weekIndex(now)
        val next = nextSchoolDay(dayIdx)
        val mins = minutesNow(now)
        val slots = daySlots(dayIdx, timetable)
        if (dayIdx >= SCHOOL_DAYS || slots.isEmpty()) {
            return DayStatus(Phase.WEEKEND, dayIdx, next)
        }
        val first = slots.first()
        val last = slots.last()
        if (mins < first.start) {
            return DayStatus(Phase.BEFORE, dayIdx, next, next = first, untilNext = first.start - mins)
        }
        if (mins >= last.end) return DayStatus(Phase.AFTER, dayIdx, next)

        var i = slots.indexOfFirst { mins >= it.start && mins < it.end }
        if (i < 0) {
            // Between two slots: the slot that just ended is current.
            i = slots.indexOfLast { mins >= it.end }.coerceAtLeast(0)
        }
        val cur = slots[i]
        val nextLesson = slots.drop(i + 1).firstOrNull { !it.isBreak }
        val len = cur.end - cur.start
        val elapsed = mins - cur.start
        return DayStatus(
            phase = if (cur.isBreak) Phase.BREAK else Phase.LESSON,
            dayIdx = dayIdx,
            nextSchoolDay = next,
            current = cur,
            next = nextLesson,
            progress = elapsed.toFloat() / len.coerceAtLeast(1),
            remaining = (len - elapsed).coerceAtLeast(0),
            untilNext = nextLesson?.let { it.start - mins } ?: 0,
        )
    }

    private val ORDINALS get() = listOf(tr("اول", "1st"), tr("دوم", "2nd"), tr("سوم", "3rd"), tr("چهارم", "4th"), tr("پنجم", "5th"), tr("ششم", "6th"), tr("هفتم", "7th"), tr("هشتم", "8th"), tr("نهم", "9th"), tr("دهم", "10th"))
}

/* ---------------- Persian calendar and dates ---------------- */

object Jalali {
    val MONTHS get() = listOf(
        tr("فروردین", "Farvardin"), tr("اردیبهشت", "Ordibehesht"), tr("خرداد", "Khordad"), tr("تیر", "Tir"), tr("مرداد", "Mordad"), tr("شهریور", "Shahrivar"),
        tr("مهر", "Mehr"), tr("آبان", "Aban"), tr("آذر", "Azar"), tr("دی", "Dey"), tr("بهمن", "Bahman"), tr("اسفند", "Esfand"),
    )

    /** Persian weekday names, index 0 = Saturday (as in the school week). */
    val WEEKDAYS get() = listOf(tr("شنبه", "Saturday"), tr("یکشنبه", "Sunday"), tr("دوشنبه", "Monday"), tr("سه‌شنبه", "Tuesday"), tr("چهارشنبه", "Wednesday"), tr("پنجشنبه", "Thursday"), tr("جمعه", "Friday"))

    /**
     * (year, month 0..11, day) of a date in the Persian (Solar Hijri) calendar.
     * Pure arithmetic: Android's java.util.Calendar does not support the Persian calendar and returned Gregorian values.
     */
    fun parts(date: LocalDate): Triple<Int, Int, Int> {
        val gdm = intArrayOf(0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334)
        val gy = date.year
        val gm = date.monthValue
        val gd = date.dayOfMonth
        val gy2 = if (gm > 2) gy + 1 else gy
        var days = 355666 + 365 * gy + (gy2 + 3) / 4 - (gy2 + 99) / 100 + (gy2 + 399) / 400 + gd + gdm[gm - 1]
        var jy = -1595 + 33 * (days / 12053)
        days %= 12053
        jy += 4 * (days / 1461)
        days %= 1461
        if (days > 365) {
            jy += (days - 1) / 365
            days = (days - 1) % 365
        }
        val jm: Int
        val jd: Int
        if (days < 186) {
            jm = 1 + days / 31
            jd = 1 + days % 31
        } else {
            jm = 7 + (days - 186) / 30
            jd = 1 + (days - 186) % 30
        }
        return Triple(jy, jm - 1, jd)
    }

    /** Persian digits for numbers, e.g. 12 → "۱۲". */
    fun digits(n: Int): String = if (isEnglish) n.toString() else n.toString().map { c -> if (c in '0'..'9') '۰' + (c - '0') else c }.joinToString("")

    /** Numeric date, e.g. "۱۴۰۵/۰۷/۱۹" (the list dates that used to show yyyy/MM/dd). */
    fun slash(date: LocalDate): String {
        if (isEnglish) return date.format(java.time.format.DateTimeFormatter.ofPattern("yyyy/MM/dd"))
        val (y, m, d) = parts(date)
        return digits(y) + "/" + digits(m + 1).padStart(2, '۰') + "/" + digits(d).padStart(2, '۰')
    }

    /** "۱۸ مهر ۱۴۰۵" (web `faDateFull`). */
    fun full(date: LocalDate): String {
        if (isEnglish) return date.format(java.time.format.DateTimeFormatter.ofPattern("d MMMM yyyy", java.util.Locale.ENGLISH))
        val (y, m, d) = parts(date)
        return "${digits(d)} ${MONTHS[m]} ${digits(y)}"
    }

    /** "۱۸ مهر" (web `faDateShort`). */
    fun short(date: LocalDate): String {
        if (isEnglish) return date.format(java.time.format.DateTimeFormatter.ofPattern("d MMM", java.util.Locale.ENGLISH))
        val (_, m, d) = parts(date)
        return "${digits(d)} ${MONTHS[m]}"
    }

    /** Long date, e.g. "شنبه ۱۹ مهر ۱۴۰۵". */
    fun longDate(date: LocalDate): String {
        if (isEnglish) return date.format(java.time.format.DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", java.util.Locale.ENGLISH))
        val (y, m, d) = parts(date)
        return "${WEEKDAYS[schoolDayIndex(date)]} ${digits(d)} ${MONTHS[m]} ${digits(y)}"
    }

    /** Index of a date in the Saturday-based week: Saturday = 0 … Friday = 6. */
    fun schoolDayIndex(date: LocalDate): Int = (date.dayOfWeek.value % 7 + 1) % 7

    /** Date of 1 Mehr (the start of the school year) that is on or before [today]. */
    fun schoolYearStart(today: LocalDate): LocalDate {
        var d = today
        for (i in 0 until 400) {
            val (_, m, day) = parts(d)
            if (m == 6 && day == 1) return d
            d = d.minusDays(1)
        }
        return today
    }

    /** "هفتهٔ اول" … "هفتهٔ دوازدهم" (as on the web). */
    fun schoolWeekLabel(today: LocalDate): String {
        if (isEnglish) {
            val s = schoolYearStart(today)
            val ws = s.minusDays(schoolDayIndex(s).toLong())
            val wn = (java.time.temporal.ChronoUnit.DAYS.between(ws, today) / 7).toInt() + 1
            return "Week $wn"
        }
        val start = schoolYearStart(today)
        val weekStart = start.minusDays(schoolDayIndex(start).toLong())
        val w = (java.time.temporal.ChronoUnit.DAYS.between(weekStart, today) / 7).toInt() + 1
        val ordinals = listOf(tr("اول", "1st"), tr("دوم", "2nd"), tr("سوم", "3rd"), tr("چهارم", "4th"), tr("پنجم", "5th"), tr("ششم", "6th"), tr("هفتم", "7th"), tr("هشتم", "8th"), tr("نهم", "9th"), tr("دهم", "10th"), tr("یازدهم", "11th"), tr("دوازدهم", "12th"))
        return if (w in 1..12) tr("هفتهٔ ${ordinals[w - 1]}", "Week ${ordinals[w - 1]}") else tr("هفتهٔ ${digits(w)}", "Week ${digits(w)}")
    }

    /** "امروز", "فردا", "دیروز", or the short date. */
    fun relativeDay(date: LocalDate, today: LocalDate): String {
        val diff = java.time.temporal.ChronoUnit.DAYS.between(today, date)
        return when (diff) {
            0L -> tr(tr("امروز", "Today"), "Today")
            1L -> tr(tr("فردا", "Tomorrow"), "Tomorrow")
            -1L -> tr(tr("دیروز", "Yesterday"), "Yesterday")
            else -> {
                if (isEnglish) return short(date)
                val (y, m, d) = parts(date)
                "${digits(d)} ${MONTHS[m]} ${digits(y)}"
            }
        }
    }

    /** Due-date label as on the web (`faRelativeDay`): امروز, فردا, پس‌فردا, دیروز, weekday, N روز پیش, or the short date. */
    fun relativeWeb(date: LocalDate, today: LocalDate): String {
        val diff = java.time.temporal.ChronoUnit.DAYS.between(today, date)
        if (isEnglish) return when {
            diff == 0L -> "Today"
            diff == 1L -> "Tomorrow"
            diff == 2L -> "In 2 days"
            diff == -1L -> "Yesterday"
            diff in 3L..6L -> date.dayOfWeek.getDisplayName(java.time.format.TextStyle.FULL, java.util.Locale.ENGLISH)
            diff in -6L..-2L -> "${-diff} days ago"
            else -> short(date)
        }
        return when {
            diff == 0L -> tr("امروز", "Today")
            diff == 1L -> tr("فردا", "Tomorrow")
            diff == 2L -> tr("پس‌فردا", "The day after tomorrow")
            diff == -1L -> tr("دیروز", "Yesterday")
            diff in 3L..6L -> WEEKDAYS[schoolDayIndex(date)]
            diff in -6L..-2L -> tr("${digits((-diff).toInt())} روز پیش", "${digits((-diff).toInt())} days ago")
            else -> short(date)
        }
    }

    /** Minutes after midnight as "HH:MM" in Persian digits. */
    fun clock(minutes: Int): String = digits(minutes / 60).padStart(2, '۰') + ":" + digits(minutes % 60).padStart(2, '۰')
}

/* ---------------- Attendance and study summaries ---------------- */

data class AttendanceSummary(val presentDays: Int, val totalDays: Int, val lateDays: Int, val excusedDays: Int) {
    val rate: Float get() = if (totalDays == 0) 1f else presentDays.toFloat() / totalDays
}

object HomeStats {
    /**
     * School days from 1 Mehr until today (inclusive). A day with any unexcused absence is absent,
     * a day with only excused absences is excused, otherwise present (late days count as present, as on the web).
     * Partial-day absences are not separated here: any absence row counts the whole day.
     */
    fun attendance(today: LocalDate, rows: List<AttendanceRow>): AttendanceSummary {
        val start = Jalali.schoolYearStart(today)
        val byDate = rows.filter { it.onDate in start..today }.groupBy { it.onDate }
        var total = 0
        var present = 0
        var excused = 0
        var d = today
        while (!d.isBefore(start)) {
            if (Jalali.schoolDayIndex(d) < HomeRules.SCHOOL_DAYS) {
                total++
                val day = byDate[d].orEmpty()
                val absences = day.filter { it.kind == "absent" }
                when {
                    absences.isEmpty() -> present++
                    absences.all { it.excused } -> excused++
                    else -> Unit // unexcused absence: neither present nor excused
                }
            }
            d = d.minusDays(1)
        }
        val late = rows.count { it.kind == "late" && it.onDate in start..today }
        return AttendanceSummary(presentDays = present, totalDays = total, lateDays = late, excusedDays = excused)
    }

    /** Study minutes per day for the last 7 days ending today (oldest first). */
    fun studyMinutes(today: LocalDate, week: StudyWeek): List<Int> =
        (6 downTo 0).map { back ->
            val day = today.minusDays(back.toLong()).toString()
            ((week[day]?.total ?: 0.0) * 60).toInt()
        }
}
