package ir.hammadreseh.nativeapp

import java.time.LocalDate
import java.time.ZoneId

/** One day's study report. `submitted` is true when the day's report exists, even with zero hours. */
data class StudyDay(val submitted: Boolean, val hours: Map<String, Double>) {
    val total: Double get() = hours.values.sum()
}

/** Hours (subject id -> hours) for a Saturday .. Friday study week, keyed by ISO day. */
typealias StudyWeek = Map<String, StudyDay>

object StudyRules {
    const val WEEK_LENGTH = 7
    const val STEP = 0.5
    const val MAX_HOURS = 12.0
    /** A day's report stays open until this hour (Tehran) on the next day. */
    const val CUTOFF_HOUR = 8L
    val tehran: ZoneId = ZoneId.of("Asia/Tehran")

    /** Hour choices, 0.5 .. 12. */
    val hourOptions: List<Double> = (1..(MAX_HOURS / STEP).toInt()).map { it * STEP }

    fun hourLabel(n: Double): String =
        if (n % 1.0 == 0.0) tr("${Jalali.digits(n.toInt())} ساعت", "${Jalali.digits(n.toInt())} hours") else tr("${Jalali.digits(n.toInt())} و نیم ساعت", "${Jalali.digits(n.toInt())} and a half hours")

    /** The report day that is open now: until 08:00 the previous day is still open. */
    fun reportDay(now: java.time.ZonedDateTime = java.time.ZonedDateTime.now(tehran)): LocalDate =
        now.minusHours(CUTOFF_HOUR).toLocalDate()

    /** Saturday that starts the school week containing [day]. */
    fun weekStart(day: LocalDate): LocalDate {
        val jsDow = day.dayOfWeek.value % 7 // Sunday = 0 … Saturday = 6
        return day.minusDays(((jsDow + 1) % 7).toLong())
    }

    val persianWeekdays: List<String> get() = listOf(tr("شنبه", "Saturday"), tr("یکشنبه", "Sunday"), tr("دوشنبه", "Monday"), tr("سه‌شنبه", "Tuesday"), tr("چهارشنبه", "Wednesday"), tr("پنجشنبه", "Thursday"), tr("جمعه", "Friday"))

    /** Persian weekday name for a day of the study week (index 0 = Saturday). */
    fun weekdayName(index: Int): String = persianWeekdays.getOrElse(index) { "" }
}
