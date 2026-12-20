package ir.hammadreseh.nativeapp

import java.time.ZonedDateTime

/** One lesson period of the school day, as in the web app's bell schedule (`DAY_BELLS`). */
data class Bell(val period: Int, val start: Int, val end: Int)

object Bells {
    private fun hm(s: String): Int {
        val (h, m) = s.split(":").map { it.toInt() }
        return h * 60 + m
    }

    private fun day(vararg p: Triple<Int, String, String>): List<Bell> =
        p.map { (n, s, e) -> Bell(n, hm(s), hm(e)) }

    /** Index 0 = Saturday … 6 = Friday. Days with no entry have no bells (no live highlight). */
    private val byDay: Map<Int, List<Bell>> = mapOf(
        // Saturday: four 85-minute periods, ends 14:00
        0 to day(Triple(1, "07:30", "08:55"), Triple(2, "09:10", "10:35"), Triple(3, "10:55", "12:20"), Triple(4, "12:35", "14:00")),
        // Sunday, Tuesday, Wednesday: three 90-minute periods, ends 12:30
        1 to day(Triple(1, "07:30", "09:00"), Triple(2, "09:20", "10:50"), Triple(3, "11:00", "12:30")),
        // Monday: three 120-minute periods, ends 14:00
        2 to day(Triple(1, "07:30", "09:30"), Triple(2, "09:45", "11:45"), Triple(3, "12:00", "14:00")),
        3 to day(Triple(1, "07:30", "09:00"), Triple(2, "09:20", "10:50"), Triple(3, "11:00", "12:30")),
        4 to day(Triple(1, "07:30", "09:00"), Triple(2, "09:20", "10:50"), Triple(3, "11:00", "12:30")),
    )

    /** Lesson bells of one school day (index as in [weekIndex]). Empty when the day has no bells. */
    fun forDay(index: Int): List<Bell> = byDay[index].orEmpty()

    /** Index in the school week (Saturday = 0) of a date in Tehran. */
    fun weekIndex(now: ZonedDateTime): Int = (now.dayOfWeek.value % 7 + 1) % 7

    /** The period running at [now], or null when no class is running. */
    fun current(now: ZonedDateTime): Bell? {
        val minutes = now.hour * 60 + now.minute
        return byDay[weekIndex(now)]?.firstOrNull { minutes >= it.start && minutes < it.end }
    }

    /** Minutes left in the period running at [now], or null. */
    fun minutesLeft(now: ZonedDateTime, bell: Bell): Int = bell.end - (now.hour * 60 + now.minute)

    /** For a split period, the minute where the first half ends (same rule as the web app). */
    fun splitMid(bell: Bell): Int = bell.start + Math.ceil((bell.end - bell.start) / 2.0).toInt()
}
