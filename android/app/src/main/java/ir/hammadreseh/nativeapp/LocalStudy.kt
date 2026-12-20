package ir.hammadreseh.nativeapp

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/*
 * Study plan, daily goal and study log kept on this device, as in the web app's local store
 * (`studyPlan`, `studyGoal`, `study` in src/lib/store.ts). These are separate from the study
 * reports sent to the school (StudyReport.kt).
 */

/** A weekly recurring study session. [days] are school-day indices (0 = Saturday … 6 = Friday). */
data class StudyPlanItem(val id: String, val subjectId: String, val days: List<Int>, val start: String, val minutes: Int)

/** One logged study session. [planId] is set when it was ticked from the plan. */
data class StudySession(val id: String, val date: String, val subjectId: String, val minutes: Int, val planId: String?)

object LocalStudy {
    private const val PREFS = "local_study"
    private const val KEY_PLAN = "plan"
    private const val KEY_GOAL = "goal"
    private const val KEY_SESSIONS = "sessions"

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun array(context: Context, key: String): JSONArray =
        runCatching { JSONArray(prefs(context).getString(key, "[]")) }.getOrElse { JSONArray() }

    /** "HH:MM" to minutes after midnight (0 when the text is not a time). */
    fun minutesOf(hhmm: String): Int {
        val parts = hhmm.split(":")
        if (parts.size != 2) return 0
        return (parts[0].toIntOrNull() ?: 0) * 60 + (parts[1].toIntOrNull() ?: 0)
    }

    /** End time of a session as "HH:MM". */
    fun endOf(start: String, minutes: Int): String {
        val t = (minutesOf(start) + minutes) % (24 * 60)
        return "%02d:%02d".format(t / 60, t % 60)
    }

    /** True when [start] is a valid "HH:MM" time. */
    fun validTime(start: String): Boolean = Regex("""^\d{2}:\d{2}$""").matches(start) &&
        start.substring(0, 2).toInt() < 24 && start.substring(3).toInt() < 60

    /** Id of the session created when a planned item is ticked on a date (same idea as `planEntryId` on the web). */
    fun entryId(planId: String, date: String): String = "p-$planId-$date"

    fun plan(context: Context): List<StudyPlanItem> {
        val arr = array(context, KEY_PLAN)
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            val days = o.getJSONArray("days")
            StudyPlanItem(
                id = o.getString("id"),
                subjectId = o.getString("subjectId"),
                days = (0 until days.length()).map { days.getInt(it) },
                start = o.getString("start"),
                minutes = o.getInt("minutes"),
            )
        }
    }

    fun savePlan(context: Context, items: List<StudyPlanItem>) {
        val arr = JSONArray()
        items.forEach { p ->
            arr.put(
                JSONObject()
                    .put("id", p.id)
                    .put("subjectId", p.subjectId)
                    .put("days", JSONArray(p.days))
                    .put("start", p.start)
                    .put("minutes", p.minutes),
            )
        }
        prefs(context).edit().putString(KEY_PLAN, arr.toString()).apply()
    }

    /** Daily goal in minutes, or null when none is set. */
    fun goal(context: Context): Int? =
        if (prefs(context).contains(KEY_GOAL)) prefs(context).getInt(KEY_GOAL, 0).takeIf { it > 0 } else null

    fun setGoal(context: Context, minutes: Int?) {
        val e = prefs(context).edit()
        if (minutes == null) e.remove(KEY_GOAL) else e.putInt(KEY_GOAL, minutes)
        e.apply()
    }

    fun sessions(context: Context): List<StudySession> {
        val arr = array(context, KEY_SESSIONS)
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            StudySession(
                id = o.getString("id"),
                date = o.getString("date"),
                subjectId = o.getString("subjectId"),
                minutes = o.getInt("minutes"),
                planId = if (o.isNull("planId")) null else o.getString("planId"),
            )
        }
    }

    private fun saveSessions(context: Context, items: List<StudySession>) {
        val arr = JSONArray()
        items.forEach { s ->
            arr.put(
                JSONObject()
                    .put("id", s.id)
                    .put("date", s.date)
                    .put("subjectId", s.subjectId)
                    .put("minutes", s.minutes)
                    .put("planId", s.planId ?: JSONObject.NULL),
            )
        }
        prefs(context).edit().putString(KEY_SESSIONS, arr.toString()).apply()
    }

    /** "Remind me before this lesson" flag, keyed by day and slot (as `lessonReminders` on the web). */
    fun lessonReminder(context: Context, key: String): Boolean =
        context.getSharedPreferences("lesson_reminders", Context.MODE_PRIVATE).getBoolean(key, false)

    fun setLessonReminder(context: Context, key: String, on: Boolean) {
        context.getSharedPreferences("lesson_reminders", Context.MODE_PRIVATE).edit().putBoolean(key, on).apply()
    }

    /** Ticks or unticks a planned item for [date]. Only past or current dates can be ticked (as on the web). */
    fun setPlanDone(context: Context, item: StudyPlanItem, date: String, done: Boolean) {
        val id = entryId(item.id, date)
        val current = sessions(context).filter { it.id != id }
        val next = if (done) current + StudySession(id, date, item.subjectId, item.minutes, item.id) else current
        saveSessions(context, next)
    }
}
