package ir.hammadreseh.nativeapp

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.os.Build
import org.json.JSONArray
import java.time.ZonedDateTime

/**
 * Notifies the student about announcements that were not seen before, as the web app does.
 * The first run on a device only records what is there, so old announcements do not flood the tray.
 * In quiet hours (22:00 to 07:00) announcements are still recorded as seen, but no notification is shown.
 */
object AnnouncementNotifier {
    const val CHANNEL_ID = "announcements"
    private const val PREFS = "announcement_notify"
    private const val KEY_SEEN = "seen"
    private const val MAX_PER_RUN = 10
    private const val ID_MIN = 2_000_000
    private const val ID_SPAN = 900_000

    fun canNotify(context: Context): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    /** Call with the announcements visible to this student. */
    fun check(context: Context, announcements: List<Announcement>, now: ZonedDateTime = ZonedDateTime.now(StudyRules.tehran)) {
        val p = prefs(context)
        val raw = p.getString(KEY_SEEN, null)
        val seen: Set<String>? = raw?.let { s ->
            runCatching { JSONArray(s) }.getOrNull()?.let { arr -> (0 until arr.length()).map { arr.getString(it) }.toSet() }
        }
        // Record everything now, so the same announcements are not reported again later.
        p.edit().putString(KEY_SEEN, JSONArray(announcements.map { it.id }).toString()).apply()
        if (seen == null) return
        // Announcements toggle off: they are recorded as seen above, but nothing is shown.
        if (!AppPrefs.notifyAnnouncements.value) return

        val fresh = announcements.filter { it.id !in seen }.take(MAX_PER_RUN)
        if (fresh.isEmpty() || !canNotify(context)) return
        if (AppPrefs.quietHours.value && inQuietHours(now)) return

        ensureChannel(context)
        val nm = context.getSystemService(NotificationManager::class.java)
        val open = context.packageManager.getLaunchIntentForPackage(context.packageName)
            ?.let { PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE) }
        fresh.forEach { a ->
            val builder = Notification.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_email)
                .setContentTitle(tr("اطلاعیهٔ تازه", "New announcement"))
                .setContentText(a.title)
                .setAutoCancel(true)
            if (open != null) builder.setContentIntent(open)
            nm.notify(ID_MIN + (hash(a.id) % ID_SPAN), builder.build())
        }
    }

    /** Called on sign-out: the next account starts fresh. */
    fun clear(context: Context) {
        prefs(context).edit().remove(KEY_SEEN).apply()
    }

    private fun inQuietHours(t: ZonedDateTime): Boolean = t.hour >= 22 || t.hour < 7

    private fun hash(s: String): Int {
        var h = 0
        for (c in s) h = h * 31 + c.code
        return Math.abs(h)
    }

    private fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return
        nm.createNotificationChannel(NotificationChannel(CHANNEL_ID, tr("اطلاعیه‌ها", "Announcements"), NotificationManager.IMPORTANCE_DEFAULT))
    }

    private fun prefs(context: Context): SharedPreferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
