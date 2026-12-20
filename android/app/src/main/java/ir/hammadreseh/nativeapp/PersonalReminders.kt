package ir.hammadreseh.nativeapp

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalTime
import java.time.ZoneId

/**
 * A personal reminder: kept on this device only, never sent to the school (same as the web app).
 * [dueOffset] is in days from the day it was created; the due time is 22:00.
 */
data class PersonalTask(
    val id: String,
    val title: String,
    val subjectId: String,
    val dueOffset: Int,
    val createdAt: Long,
) {
    /** The reminder shown in the homework list. */
    fun toHomework(zone: ZoneId = ZoneId.systemDefault()): Homework {
        val created = Instant.ofEpochMilli(createdAt).atZone(zone)
        val due = created.toLocalDate().plusDays(dueOffset.toLong()).atTime(LocalTime.of(22, 0)).atZone(zone)
        return Homework(
            id = id,
            subjectId = subjectId,
            title = title,
            description = tr("یادآور شخصی که خودتان روی این دستگاه ساخته‌اید. این مورد برای معلم ارسال نمی‌شود.", "Personal reminder you created on this device. It is not sent to the teacher."),
            priority = "medium",
            steps = emptyList(),
            attachmentName = null,
            attachmentKind = null,
            attachmentSize = null,
            assignedAt = created.toOffsetDateTime(),
            dueAt = due.toOffsetDateTime(),
            personal = true,
        )
    }
}

object PersonalReminders {
    private const val PREFS = "personal_reminders"
    private const val KEY_TASKS = "tasks"
    private const val KEY_DONE = "done"

    fun load(context: Context): List<PersonalTask> {
        val raw = prefs(context).getString(KEY_TASKS, null) ?: return emptyList()
        val arr = runCatching { JSONArray(raw) }.getOrNull() ?: return emptyList()
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            PersonalTask(
                id = o.getString("id"),
                title = o.getString("title"),
                subjectId = o.getString("subjectId"),
                dueOffset = o.getInt("dueOffset"),
                createdAt = o.getLong("createdAt"),
            )
        }
    }

    fun add(context: Context, task: PersonalTask) {
        val list = load(context) + task
        val arr = JSONArray()
        list.forEach { t ->
            arr.put(
                JSONObject()
                    .put("id", t.id)
                    .put("title", t.title)
                    .put("subjectId", t.subjectId)
                    .put("dueOffset", t.dueOffset)
                    .put("createdAt", t.createdAt),
            )
        }
        prefs(context).edit().putString(KEY_TASKS, arr.toString()).apply()
    }

    fun remove(context: Context, id: String) {
        val list = load(context).filter { it.id != id }
        val arr = JSONArray()
        list.forEach { t ->
            arr.put(
                JSONObject()
                    .put("id", t.id)
                    .put("title", t.title)
                    .put("subjectId", t.subjectId)
                    .put("dueOffset", t.dueOffset)
                    .put("createdAt", t.createdAt),
            )
        }
        prefs(context).edit().putString(KEY_TASKS, arr.toString()).apply()
        setDone(context, id, false)
    }

    /** Ids of personal reminders marked done on this device. */
    fun loadDone(context: Context): Set<String> {
        val raw = prefs(context).getString(KEY_DONE, null) ?: return emptySet()
        val arr = runCatching { JSONArray(raw) }.getOrNull() ?: return emptySet()
        return (0 until arr.length()).map { arr.getString(it) }.toSet()
    }

    fun setDone(context: Context, id: String, done: Boolean) {
        val current = loadDone(context).toMutableSet()
        if (done) current.add(id) else current.remove(id)
        prefs(context).edit().putString(KEY_DONE, JSONArray(current.toList()).toString()).apply()
    }

    fun newId(): String = "p-" + java.lang.Long.toString(System.currentTimeMillis(), 36)

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
