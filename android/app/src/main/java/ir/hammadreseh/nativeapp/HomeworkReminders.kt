package ir.hammadreseh.nativeapp

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.content.SharedPreferences
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.LocalTime

/**
 * Local reminders for official homework, ported from the web app's `notifyPlan.ts`:
 * one reminder at 16:00 on the day before the due date, no reminders for finished items,
 * none inside quiet hours (22:00 to 07:00), at most [MAX_PENDING].
 */
object HomeworkReminders {
    const val CHANNEL_ID = "homework"
    private const val PREFS = "homework_reminders"
    private const val KEY_IDS = "scheduled_ids"
    private const val REMINDER_HOUR = 16
    private const val QUIET_START = 22
    private const val QUIET_END = 7
    private const val MAX_PENDING = 60
    private const val ID_MIN = 100000
    private const val ID_SPAN = 900000
    private val zone: ZoneId = ZoneId.systemDefault()

    data class Planned(val id: Int, val atMillis: Long, val title: String, val body: String)

    fun notificationId(homeworkId: String): Int {
        var h = 0
        for (c in homeworkId) h = h * 31 + c.code
        return ID_MIN + (Math.abs(h) % ID_SPAN)
    }

    /** The reminders to schedule now, earliest first. Pure: no Android calls, so the rules are easy to check. */
    fun plan(items: List<Homework>, done: Set<String>, subjectName: (String) -> String, now: ZonedDateTime, quiet: Boolean): List<Planned> {
        val out = mutableListOf<Planned>()
        for (hw in items) {
            if (hw.id in done) continue
            val due = hw.dueAt.atZoneSameInstant(zone)
            val at = due.toLocalDate().minusDays(1).atTime(LocalTime.of(REMINDER_HOUR, 0)).atZone(zone)
            if (!at.isAfter(now.plusMinutes(1))) continue
            if (quiet && inQuietHours(at)) continue
            out += Planned(
                id = notificationId(hw.id),
                atMillis = at.toInstant().toEpochMilli(),
                title = tr("مهلت تکلیف: ${subjectName(hw.subjectId)}", "Homework due: ${subjectName(hw.subjectId)}"),
                body = hw.title,
            )
        }
        return out.sortedBy { it.atMillis }.take(MAX_PENDING)
    }

    private fun inQuietHours(t: ZonedDateTime): Boolean = t.hour >= QUIET_START || t.hour < QUIET_END

    /** Replaces every homework reminder with a fresh plan. Quiet hours are on, as in the web defaults. */
    fun refresh(context: Context, homework: List<Homework>, done: Set<String>) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val p = prefs(context)
        // Cancel the previous plan first, so changed or finished items do not fire.
        p.getStringSet(KEY_IDS, emptySet()).orEmpty().forEach { s ->
            val id = s.toInt()
            pendingFor(context, id, title = "", body = "", create = false)?.let { pi ->
                am.cancel(pi)
                pi.cancel()
            }
        }
        // Homework toggle off: no reminders at all. Quiet hours follow the profile setting.
        val planned = if (AppPrefs.notifyHomework.value) {
            plan(homework, done, Subjects::name, ZonedDateTime.now(zone), quiet = AppPrefs.quietHours.value)
        } else {
            emptyList()
        }
        planned.forEach { r ->
            val pi = pendingFor(context, r.id, r.title, r.body, create = true)!!
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.atMillis, pi)
        }
        p.edit().putStringSet(KEY_IDS, planned.map { it.id.toString() }.toSet()).apply()
    }

    /** Called on sign-out: no reminders for the next account. */
    fun cancelAll(context: Context) {
        refresh(context, emptyList(), emptySet())
    }

    private fun pendingFor(context: Context, id: Int, title: String, body: String, create: Boolean): PendingIntent? {
        val intent = Intent(context, HomeworkReminderReceiver::class.java)
            .putExtra(HomeworkReminderReceiver.EXTRA_TITLE, title)
            .putExtra(HomeworkReminderReceiver.EXTRA_BODY, body)
            .putExtra(HomeworkReminderReceiver.EXTRA_ID, id)
        var flags = PendingIntent.FLAG_IMMUTABLE
        flags = flags or if (create) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE
        return PendingIntent.getBroadcast(context, id, intent, flags)
    }

    /** Creates the channel once; safe to call many times. */
    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return
        nm.createNotificationChannel(NotificationChannel(CHANNEL_ID, tr("یادآور تکلیف", "Homework reminder"), NotificationManager.IMPORTANCE_DEFAULT))
    }

    private fun prefs(context: Context): SharedPreferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
