package ir.hammadreseh.nativeapp

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import java.time.ZoneId
import java.time.ZonedDateTime

/**
 * "یادآوری شروع کلاس": one local reminder [LEAD_MINUTES] before each lesson bell, for the next
 * [DAYS_AHEAD] days. Uses the class timetable and the bell schedule (`Bells`, from the web `DAY_BELLS`).
 * No reminders on days without bells (Thursday, Friday) and none inside quiet hours.
 */
object ClassReminders {
    const val CHANNEL_ID = "class"
    private const val PREFS = "class_reminders"
    private const val KEY_IDS = "scheduled_ids"
    const val LEAD_MINUTES = 10L
    private const val DAYS_AHEAD = 7L
    private const val MAX_PENDING = 60
    private const val ID_MIN = 1_000_000
    private const val ID_SPAN = 900_000
    private const val QUIET_START = 22
    private const val QUIET_END = 7
    private val zone: ZoneId = ZoneId.of("Asia/Tehran")
    private val PERIOD_ORDINALS get() = listOf(tr("اول", "1st"), tr("دوم", "2nd"), tr("سوم", "3rd"), tr("چهارم", "4th"))

    data class Planned(val id: Int, val atMillis: Long, val title: String, val body: String)

    fun notificationId(key: String): Int {
        var h = 0
        for (c in key) h = h * 31 + c.code
        return ID_MIN + (Math.abs(h) % ID_SPAN)
    }

    /** The reminders to schedule now, earliest first. Pure: no Android calls. */
    fun plan(
        timetable: List<List<TimetableSlot>>,
        now: ZonedDateTime,
        quiet: Boolean,
        subjectName: (String) -> String,
    ): List<Planned> {
        val out = mutableListOf<Planned>()
        val today = now.toLocalDate()
        for (offset in 0..DAYS_AHEAD) {
            val date = today.plusDays(offset)
            val dayIdx = Jalali.schoolDayIndex(date)
            val slots = timetable.getOrNull(dayIdx) ?: continue
            for (bell in Bells.forDay(dayIdx)) {
                val slot = slots.getOrNull(bell.period - 1) ?: continue
                val names = slot.halves.map { it.subjectId }.filter { it.isNotBlank() }.map(subjectName)
                if (names.isEmpty()) continue
                val at = date.atStartOfDay(zone).plusMinutes(bell.start.toLong()).minusMinutes(LEAD_MINUTES)
                if (!at.isAfter(now.plusMinutes(1))) continue
                if (quiet && (at.hour >= QUIET_START || at.hour < QUIET_END)) continue
                out += Planned(
                    id = notificationId("class-$date-${bell.period}"),
                    atMillis = at.toInstant().toEpochMilli(),
                    title = tr("شروع کلاس: ${names.joinToString(" / ")}", "Class starts: ${names.joinToString(" / ")}"),
                    body = tr("${Jalali.digits(LEAD_MINUTES.toInt())} دقیقه دیگر • ${PERIOD_ORDINALS.getOrElse(bell.period - 1) { "" }} زنگ", "${Jalali.digits(LEAD_MINUTES.toInt())} min left • ${PERIOD_ORDINALS.getOrElse(bell.period - 1) { "" }} period").replace("  ", " "),
                )
            }
        }
        return out.sortedBy { it.atMillis }.take(MAX_PENDING)
    }

    /**
     * Replaces every class reminder. With [enabled] false, only cancels what was scheduled before.
     */
    fun refresh(context: Context, timetable: List<List<TimetableSlot>>, enabled: Boolean, quiet: Boolean) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val p = prefs(context)
        p.getStringSet(KEY_IDS, emptySet()).orEmpty().forEach { s ->
            pendingFor(context, s.toInt(), "", "", create = false)?.let { pi ->
                am.cancel(pi)
                pi.cancel()
            }
        }
        val planned = if (enabled) plan(timetable, ZonedDateTime.now(zone), quiet, Subjects::name) else emptyList()
        planned.forEach { r ->
            val pi = pendingFor(context, r.id, r.title, r.body, create = true)!!
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.atMillis, pi)
        }
        p.edit().putStringSet(KEY_IDS, planned.map { it.id.toString() }.toSet()).apply()
    }

    private fun pendingFor(context: Context, id: Int, title: String, body: String, create: Boolean): PendingIntent? {
        val intent = Intent(context, ClassReminderReceiver::class.java)
            .putExtra(ClassReminderReceiver.EXTRA_TITLE, title)
            .putExtra(ClassReminderReceiver.EXTRA_BODY, body)
            .putExtra(ClassReminderReceiver.EXTRA_ID, id)
        var flags = PendingIntent.FLAG_IMMUTABLE
        flags = flags or if (create) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE
        return PendingIntent.getBroadcast(context, id, intent, flags)
    }

    private fun prefs(context: Context): SharedPreferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
