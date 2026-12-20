package ir.hammadreseh.nativeapp

import android.content.Context
import org.json.JSONObject

/**
 * Read state for announcements, kept on this device (the web app keeps it in local storage too).
 * An announcement with no stored state uses its `unreadByDefault` flag, as on the web.
 */
object AnnouncementReads {
    private const val PREFS = "announcement_reads"
    private const val KEY = "read"

    /** Stored state: id -> true (read) or false (unread). */
    fun load(context: Context): Map<String, Boolean> {
        val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return emptyMap()
        val o = runCatching { JSONObject(raw) }.getOrNull() ?: return emptyMap()
        return o.keys().asSequence().associateWith { o.optBoolean(it, false) }
    }

    fun save(context: Context, state: Map<String, Boolean>) {
        val o = JSONObject()
        state.forEach { (k, v) -> o.put(k, v) }
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, o.toString()).apply()
    }

    fun isUnread(a: Announcement, state: Map<String, Boolean>): Boolean =
        state[a.id]?.not() ?: a.unreadByDefault
}
