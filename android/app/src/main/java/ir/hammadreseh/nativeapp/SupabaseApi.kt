package ir.hammadreseh.nativeapp

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Thin client for Supabase Auth (GoTrue) and PostgREST, using only the publishable key.
 * Every query runs under the user's own token, so RLS in the database decides what is visible.
 */
object SupabaseApi {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    private val jsonType = "application/json; charset=utf-8".toMediaType()
    private val LOAD_ERROR get() = tr("خطا در دریافت اطلاعات. اتصال اینترنت را بررسی کنید.", "Failed to load data. Check your internet connection.")
    private val SAVE_ERROR get() = tr("ذخیره انجام نشد. اتصال اینترنت را بررسی کنید.", "Save failed. Check your internet connection.")

    // ---------- Auth ----------

    /** Signs in with a student username. The internal e-mail address is never shown to the user. */
    fun signIn(username: String, password: String): AuthSession {
        val u = username.trim().lowercase()
        if (!Regex("^[a-z0-9_]{3,32}$").matches(u)) throw AuthException(tr("ایمیل یا رمز عبور درست نیست.", "Incorrect email or password."))
        val body = JSONObject()
            .put("email", "$u@${AppConfig.INTERNAL_DOMAIN}")
            .put("password", password)
            .toString()
        return token("password", body)
    }

    fun refresh(refreshToken: String): AuthSession =
        token("refresh_token", JSONObject().put("refresh_token", refreshToken).toString())

    private fun token(grant: String, body: String): AuthSession {
        val req = Request.Builder()
            .url("${AppConfig.SUPABASE_URL}/auth/v1/token?grant_type=$grant")
            .header("apikey", AppConfig.PUBLISHABLE_KEY)
            .post(body.toRequestBody(jsonType))
            .build()
        http.newCall(req).execute().use { res ->
            val text = res.body?.string().orEmpty()
            if (!res.isSuccessful) {
                throw AuthException(
                    if (grant == "password") tr("ایمیل یا رمز عبور درست نیست.", "Incorrect email or password.")
                    else tr("نشست شما منقضی شده است. دوباره وارد شوید.", "Your session has expired. Please sign in again.")
                )
            }
            val root = JSONObject(text)
            val expiresIn = root.optLong("expires_in", 3600L)
            return AuthSession(
                userId = root.getJSONObject("user").getString("id"),
                accessToken = root.getString("access_token"),
                refreshToken = root.getString("refresh_token"),
                expiresAtMillis = System.currentTimeMillis() + expiresIn * 1000L,
            )
        }
    }

    fun signOut(session: AuthSession) {
        // Local sign-out still happens even if this network call fails.
        runCatching {
            authed(session, "/auth/v1/logout", "POST", "{}").use { }
        }
    }

    // ---------- Account ----------

    /** Reads the account's role and profile, as the Windows app does. */
    fun loadAccount(session: AuthSession): AccountInfo {
        val isAdmin = rpcIsAdmin(session)
        val teacher = rest(session, "teachers?select=subject_id&user_id=eq.${session.userId}").optJSONObject(0)
        val deputy = rest(session, "deputies?select=kind&user_id=eq.${session.userId}").optJSONObject(0)
        val prof = rest(session, "profiles?select=full_name,class_name&id=eq.${session.userId}").optJSONObject(0)

        val role = when {
            isAdmin -> Role.ADMIN
            deputy != null -> Role.DEPUTY
            teacher != null -> Role.TEACHER
            else -> Role.STUDENT
        }
        return AccountInfo(
            role = role,
            subjectId = teacher?.str("subject_id"),
            deputyKind = deputy?.str("kind"),
            profile = Profile(
                fullName = prof?.str("full_name").orEmpty(),
                className = prof?.str("class_name").orEmpty(),
            ),
            passwordSuggested = passwordSuggested(session),
        )
    }

    private fun rpcIsAdmin(session: AuthSession): Boolean =
        authed(session, "/rest/v1/rpc/is_admin", "POST", "{}").use { res ->
            if (!res.isSuccessful) throw AuthException(LOAD_ERROR)
            res.body?.string()?.trim() == "true"
        }

    private fun passwordSuggested(session: AuthSession): Boolean =
        runCatching {
            authed(session, "/auth/v1/user", "GET", null).use { res ->
                if (!res.isSuccessful) return@use false
                val root = JSONObject(res.body?.string().orEmpty())
                root.optJSONObject("user_metadata")?.optBoolean("password_change_suggested", false) == true
            }
        }.getOrDefault(false)

    private fun rest(session: AuthSession, pathAndQuery: String): JSONArray =
        authed(session, "/rest/v1/$pathAndQuery", "GET", null).use { res ->
            if (!res.isSuccessful) throw AuthException(LOAD_ERROR)
            JSONArray(res.body?.string().orEmpty().ifBlank { "[]" })
        }

    // ---------- Homework ----------

    /** Homework rows visible to this user (RLS decides), earliest due first. */
    fun loadHomework(session: AuthSession): List<Homework> {
        val rows = rest(
            session,
            "homework?select=id,subject_id,title,description,priority,steps,attachment,assigned_at,due_at&order=due_at.asc",
        )
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            val steps = r.optJSONArray("steps") ?: JSONArray()
            val att = r.optJSONObject("attachment")
            Homework(
                id = r.getString("id"),
                subjectId = r.getString("subject_id"),
                title = r.getString("title"),
                description = r.str("description").orEmpty(),
                priority = r.str("priority") ?: "medium",
                steps = (0 until steps.length()).map { steps.optString(it) },
                attachmentName = att?.str("name"),
                attachmentKind = att?.str("kind"),
                attachmentSize = att?.str("size"),
                assignedAt = java.time.OffsetDateTime.parse(r.getString("assigned_at")),
                dueAt = java.time.OffsetDateTime.parse(r.getString("due_at")),
            )
        }
    }

    /** The student's own progress rows, keyed by homework id. */
    fun loadProgress(session: AuthSession): Map<String, HomeworkProgress> {
        val rows = rest(
            session,
            "homework_progress?select=homework_id,done,done_at,note,steps_done&student_id=eq.${session.userId}",
        )
        return (0 until rows.length()).associate { i ->
            val r = rows.getJSONObject(i)
            val steps = r.optJSONArray("steps_done") ?: JSONArray()
            r.getString("homework_id") to HomeworkProgress(
                done = r.optBoolean("done", false),
                doneAt = r.str("done_at"),
                note = r.str("note").orEmpty(),
                stepsDone = (0 until steps.length()).map { steps.optInt(it) },
            )
        }
    }

    /** Saves this student's progress for one homework item. Writes only the student's own row. */
    fun saveProgress(session: AuthSession, homeworkId: String, progress: HomeworkProgress) {
        val body = JSONObject()
            .put("student_id", session.userId)
            .put("homework_id", homeworkId)
            .put("done", progress.done)
            .put("done_at", progress.doneAt ?: JSONObject.NULL)
            .put("note", progress.note)
            .put("steps_done", JSONArray(progress.stepsDone))
            .put("updated_at", java.time.Instant.now().toString())
            .toString()
        val req = Request.Builder()
            .url("${AppConfig.SUPABASE_URL}/rest/v1/homework_progress?on_conflict=student_id,homework_id")
            .header("apikey", AppConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .header("Prefer", "resolution=merge-duplicates,return=minimal")
            .post(body.toRequestBody(jsonType))
            .build()
        http.newCall(req).execute().use { res ->
            if (!res.isSuccessful) throw AuthException(SAVE_ERROR)
        }
    }

    // ---------- Grades and points (student) ----------

    /** The student's own grades. RLS limits the rows; the filter is kept as well so the query is explicit. */
    fun loadGrades(session: AuthSession): List<GradeRow> {
        val rows = rest(
            session,
            "grades?select=id,subject_id,score,max,title,kind,given_on&student_id=eq.${session.userId}&order=given_on.asc,id.asc",
        )
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            GradeRow(
                id = r.getString("id"),
                subjectId = r.getString("subject_id"),
                score = r.getDouble("score"),
                max = r.getDouble("max"),
                title = r.str("title"),
                kind = r.str("kind"),
                givenOn = java.time.LocalDate.parse(r.getString("given_on")),
            )
        }
    }

    fun loadPoints(session: AuthSession): List<PointRow> {
        val rows = rest(
            session,
            "points?select=id,delta,reason,subject_id,given_on&student_id=eq.${session.userId}&order=given_on.desc,id.desc",
        )
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            PointRow(
                id = r.getString("id"),
                delta = r.getInt("delta"),
                reason = r.str("reason").orEmpty(),
                subjectId = r.str("subject_id"),
                givenOn = java.time.LocalDate.parse(r.getString("given_on")),
            )
        }
    }

    // ---------- Attendance (student) ----------

    /** The student's late and absent events, newest day first. */
    fun loadAttendance(session: AuthSession): List<AttendanceRow> {
        val rows = rest(
            session,
            "attendance?select=id,on_date,period,kind,excused,note&student_id=eq.${session.userId}&order=on_date.desc,period.asc",
        )
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            AttendanceRow(
                id = r.getString("id"),
                onDate = java.time.LocalDate.parse(r.getString("on_date")),
                period = r.optInt("period", 0),
                kind = r.getString("kind"),
                excused = r.optBoolean("excused", false),
                note = r.str("note"),
            )
        }
    }

    // ---------- Weekly timetable (class) ----------

    /**
     * The timetable of one class: days (index 0 = Saturday), each a list of periods.
     * Stored in `class_content` under the key `timetable:<class code>`; every student can read it.
     */
    fun loadTimetable(session: AuthSession, classCode: String): List<List<TimetableSlot>> {
        val rows = rest(session, "class_content?select=value&key=eq.timetable%3A$classCode")
        if (rows.length() == 0) return emptyList()
        val days = rows.getJSONObject(0).optJSONArray("value") ?: return emptyList()
        return (0 until days.length()).map { d ->
            val periods = days.optJSONArray(d) ?: JSONArray()
            (0 until periods.length()).map { p -> parseSlot(periods.getJSONObject(p)) }
        }
    }

    private fun parseSlot(o: JSONObject): TimetableSlot {
        val split = o.optJSONArray("split")
        return if (split != null) {
            TimetableSlot((0 until split.length()).map { parseLesson(split.getJSONObject(it)) }.take(2))
        } else {
            TimetableSlot(listOf(parseLesson(o)))
        }
    }

    private fun parseLesson(o: JSONObject): TimetableLesson = TimetableLesson(
        subjectId = o.optString("subjectId"),
        topic = o.optString("topic"),
        note = o.str("note")?.takeIf { it.isNotBlank() },
        teacher = o.str("teacher"),
    )

    // ---------- Announcements ----------

    /**
     * Announcements visible to a student of [classCode]: those with no class list, or with this class in it.
     * Pinned first, then newest first. The web app keeps read/unread state on the device; this app does not yet.
     */
    fun loadAnnouncements(session: AuthSession, classCode: String): List<Announcement> {
        val rows = rest(session, "class_content?select=value&key=eq.announcements")
        if (rows.length() == 0) return emptyList()
        val list = rows.getJSONObject(0).optJSONArray("value") ?: return emptyList()
        val all = (0 until list.length()).map { parseAnnouncement(list.getJSONObject(it)) }
        return all
            .filter { it.classes.isEmpty() || (classCode.isNotBlank() && it.classes.contains(classCode)) }
            .sortedWith(compareByDescending<Announcement> { it.pinned }.thenBy { it.postedDaysAgo })
    }

    private fun parseAnnouncement(o: JSONObject): Announcement {
        val body = o.optJSONArray("body")
        val classes = o.optJSONArray("classes")
        return Announcement(
            id = o.optString("id"),
            title = o.optString("title"),
            summary = o.optString("summary"),
            body = if (body == null) emptyList() else (0 until body.length()).map { body.optString(it) },
            tag = o.optString("tag"),
            tone = o.optString("tone", "neutral"),
            postedDaysAgo = o.optInt("daysAgo", 0),
            author = o.optString("author"),
            pinned = o.optBoolean("pinned", false),
            classes = if (classes == null) emptyList() else (0 until classes.length()).map { classes.optString(it) },
            eventDate = parseEventDate(o)
                ?: if (o.has("eventOffset") && !o.isNull("eventOffset")) java.time.LocalDate.now().plusDays(o.getLong("eventOffset")) else null,
            unreadByDefault = o.optBoolean("unreadByDefault", false),
        )
    }

    /** `eventDate` is stored as an ISO timestamp (or a date). Converted to the device's day. */
    private fun parseEventDate(o: JSONObject): java.time.LocalDate? {
        val raw = o.str("eventDate") ?: return null
        return runCatching {
            java.time.OffsetDateTime.parse(raw).atZoneSameInstant(java.time.ZoneId.systemDefault()).toLocalDate()
        }.getOrElse { runCatching { java.time.LocalDate.parse(raw.take(10)) }.getOrNull() }
    }

    // ---------- Exam schedules ----------

    /** Exam schedules visible to this user (RLS: all classes, or the student's own class), with their rows. */
    fun loadExamSchedules(session: AuthSession, classCode: String): List<ExamSchedule> {
        val rows = rest(
            session,
            "exam_schedules?select=id,kind,kind_label,classes,notes,created_at,exam_items(exam_date,book,lesson_from,lesson_to,position)&order=created_at.desc",
        )
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            val classes = r.optJSONArray("classes")
            val list = r.optJSONArray("exam_items") ?: JSONArray()
            val items = (0 until list.length()).map { j -> list.getJSONObject(j) }
                .sortedWith(compareBy<JSONObject> { it.optInt("position", 0) }.thenBy { it.optString("exam_date") })
                .map { it ->
                    ExamItem(
                        date = java.time.LocalDate.parse(it.getString("exam_date")),
                        book = it.optString("book"),
                        lessonFrom = it.optInt("lesson_from", 0),
                        lessonTo = it.optInt("lesson_to", 0),
                    )
                }
            ExamSchedule(
                id = r.getString("id"),
                kind = r.optString("kind"),
                kindLabel = r.optString("kind_label"),
                classes = if (classes == null) emptyList() else (0 until classes.length()).map { classes.optString(it) },
                notes = r.optString("notes"),
                items = items,
            )
        }.filter { it.classes.isEmpty() || (classCode.isNotBlank() && it.classes.contains(classCode)) }
    }

    // ---------- Requests (student) ----------

    /** The student's own requests, newest first. */
    fun loadRequests(session: AuthSession): List<SupportRequest> {
        val rows = rest(
            session,
            "support_requests?select=id,category,body,status,staff_reply,created_at&student_id=eq.${session.userId}&order=created_at.desc",
        )
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            SupportRequest(
                id = r.getString("id"),
                category = r.optString("category"),
                body = r.optString("body"),
                status = r.optString("status", "new"),
                staffReply = r.str("staff_reply").orEmpty(),
                createdAt = java.time.OffsetDateTime.parse(r.getString("created_at")),
            )
        }
    }

    /** Creates a request for the signed-in student. The database sets the student id and checks the text length. */
    fun createRequest(session: AuthSession, category: String, body: String) {
        val payload = JSONObject()
            .put("student_id", session.userId)
            .put("category", category)
            .put("body", body.trim())
            .toString()
        val req = Request.Builder()
            .url("${AppConfig.SUPABASE_URL}/rest/v1/support_requests")
            .header("apikey", AppConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .header("Prefer", "return=minimal")
            .post(payload.toRequestBody(jsonType))
            .build()
        http.newCall(req).execute().use { res ->
            if (!res.isSuccessful) throw AuthException(SAVE_ERROR)
        }
    }

    // ---------- Advisor («مشاور هم‌مدرسه») ----------

    fun loadAdvisorConsent(session: AuthSession): AdvisorConsent {
        val rows = rest(session, "advisor_consent?select=allowed&user_id=eq.${session.userId}")
        if (rows.length() == 0) return AdvisorConsent(decided = false, allowed = false)
        return AdvisorConsent(decided = true, allowed = rows.getJSONObject(0).optBoolean("allowed", false))
    }

    fun saveAdvisorConsent(session: AuthSession, allowed: Boolean) {
        val body = JSONObject()
            .put("user_id", session.userId)
            .put("allowed", allowed)
            .put("updated_at", java.time.Instant.now().toString())
            .toString()
        val req = Request.Builder()
            .url("${AppConfig.SUPABASE_URL}/rest/v1/advisor_consent?on_conflict=user_id")
            .header("apikey", AppConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .header("Prefer", "resolution=merge-duplicates,return=minimal")
            .post(body.toRequestBody(jsonType))
            .build()
        http.newCall(req).execute().use { res ->
            if (!res.isSuccessful) throw AuthException(SAVE_ERROR)
        }
    }

    /** Hours per subject for the study week that starts on [start] (ISO date, Saturday). */
    fun loadStudyHours(session: AuthSession, startIso: String, endIso: String): Map<String, Double> {
        val rows = rest(
            session,
            "study_hours?select=subject_id,hours&user_id=eq.${session.userId}&and=(day.gte.$startIso,day.lte.$endIso)",
        )
        val out = linkedMapOf<String, Double>()
        for (i in 0 until rows.length()) {
            val r = rows.getJSONObject(i)
            val id = r.optString("subject_id")
            out[id] = (out[id] ?: 0.0) + r.optDouble("hours", 0.0)
        }
        return out
    }

    /** Sends one question with the summary to the `student-advisor` Edge Function. Returns the suggestion text. */
    fun askAdvisor(session: AuthSession, summary: String, message: String): String {
        val body = JSONObject().put("summary", summary).put("message", message).toString()
        val req = Request.Builder()
            .url("${AppConfig.SUPABASE_URL}/functions/v1/student-advisor")
            .header("apikey", AppConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .post(body.toRequestBody(jsonType))
            .build()
        http.newCall(req).execute().use { res ->
            val text = res.body?.string().orEmpty()
            val json = runCatching { JSONObject(text) }.getOrNull()
            if (!res.isSuccessful) {
                throw AuthException(
                    when (json?.optString("error")) {
                        "consent_required" -> tr("برای استفاده از مشاور، اجازهٔ دسترسی لازم است.", "The advisor needs your permission to be used.")
                        "unauthorized" -> tr("نشست شما منقضی شده است. دوباره وارد شوید.", "Your session has expired. Please sign in again.")
                        "upstream_error" -> tr("سرویس مشاور پاسخ نداد (کد ${json?.optInt("status", 0) ?: 0}).", "The advisor service did not respond (code ${json?.optInt("status", 0) ?: 0}).")
                        else -> tr("پیشنهاد دریافت نشد (کد ${res.code}).", "Could not get a suggestion (code ${res.code}).")
                    },
                )
            }
            return json?.optString("suggestion")?.takeIf { it.isNotBlank() }
                ?: throw AuthException(tr("پیشنهادی دریافت نشد.", "No suggestion received."))
        }
    }

    // ---------- Study reports (student) ----------

    /** The student's own study reports for the week that starts on [startIso]. */
    fun loadStudyWeek(session: AuthSession, startIso: String, endIso: String): StudyWeek {
        val days = rest(session, "study_days?select=day&user_id=eq.${session.userId}&and=(day.gte.$startIso,day.lte.$endIso)")
        val hours = rest(session, "study_hours?select=day,subject_id,hours&user_id=eq.${session.userId}&and=(day.gte.$startIso,day.lte.$endIso)")
        val byDay = linkedMapOf<String, Pair<Boolean, MutableMap<String, Double>>>()
        for (i in 0 until days.length()) {
            byDay[days.getJSONObject(i).getString("day")] = true to mutableMapOf()
        }
        for (i in 0 until hours.length()) {
            val r = hours.getJSONObject(i)
            val day = r.getString("day")
            val entry = byDay.getOrPut(day) { false to mutableMapOf() }
            entry.second[r.getString("subject_id")] = r.optDouble("hours", 0.0)
        }
        return byDay.mapValues { (_, v) -> StudyDay(submitted = v.first, hours = v.second.toMap()) }
    }

    /**
     * Submits a day's report with one database call. Hours of 0 or less are not stored.
     * The database replaces the day's old rows, or changes nothing.
     */
    fun submitStudyDay(session: AuthSession, day: String, hours: Map<String, Double>) {
        val payloadHours = JSONObject()
        for ((k, h) in hours) if (h > 0) payloadHours.put(k, h)
        val body = JSONObject().put("p_day", day).put("p_hours", payloadHours).toString()
        val req = Request.Builder()
            .url("${AppConfig.SUPABASE_URL}/rest/v1/rpc/submit_study_day")
            .header("apikey", AppConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .post(body.toRequestBody(jsonType))
            .build()
        http.newCall(req).execute().use { res ->
            if (!res.isSuccessful) throw AuthException(tr("ثبت گزارش انجام نشد. دوباره امتحان کنید.", "Report submission failed. Try again."))
        }
    }

    // ---------- Staff homework (teacher, upbringing deputy, admin) ----------

    /** Creates a homework row when [id] is null, otherwise updates that row. RLS decides which subjects the account may write. */
    fun saveStaffHomework(session: AuthSession, id: String?, input: StaffHomeworkInput) {
        val dueAt = java.time.LocalDate.parse(input.dueDate)
            .atTime(java.time.LocalTime.parse(input.dueTime))
            .atZone(java.time.ZoneId.systemDefault())
            .toInstant()
            .toString()
        val row = JSONObject()
            .put("subject_id", input.subjectId)
            .put("title", input.title.trim())
            .put("description", input.description.trim())
            .put("priority", input.priority)
            .put("steps", JSONArray(input.steps.map { it.trim() }.filter { it.isNotEmpty() }))
            .put("due_at", dueAt)
        if (id != null) {
            send(session, "/rest/v1/homework?id=eq.$id", "PATCH", row.toString(), "return=minimal")
        } else {
            row.put("id", "hw-${java.util.UUID.randomUUID()}")
                .put("assigned_at", java.time.Instant.now().toString())
                .put("created_by", session.userId)
            send(session, "/rest/v1/homework", "POST", row.toString(), "return=minimal")
        }
    }

    fun deleteStaffHomework(session: AuthSession, id: String) {
        send(session, "/rest/v1/homework?id=eq.$id", "DELETE", null, null)
    }

    /** Sends one write request and throws [AuthException] with a Persian message when it fails. */
    private fun send(session: AuthSession, path: String, method: String, body: String?, prefer: String?): String {
        val builder = Request.Builder()
            .url("${AppConfig.SUPABASE_URL}$path")
            .header("apikey", AppConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .method(method, body?.toRequestBody(jsonType))
        if (prefer != null) builder.header("Prefer", prefer)
        return http.newCall(builder.build()).execute().use { res ->
            if (!res.isSuccessful) throw AuthException(SAVE_ERROR)
            res.body?.string().orEmpty()
        }
    }

    /** Class-wide message (web `ClassMessageDialog`): one row in `messages` with no user. Upbringing deputy only (RLS). */
    fun sendClassMessage(session: AuthSession, body: String) {
        val payload = JSONObject().put("body", body).put("user_id", JSONObject.NULL).toString()
        send(session, "/rest/v1/messages", "POST", payload, "return=minimal")
    }

    // ---------- Staff requests (admin, deputies) ----------

    /** Every student request, newest first. RLS limits this to staff. */
    fun loadAllRequests(session: AuthSession): List<StaffRequest> {
        val rows = rest(session, "support_requests?select=id,student_id,category,body,status,staff_reply,created_at&order=created_at.desc")
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            StaffRequest(
                id = r.getString("id"),
                studentId = r.getString("student_id"),
                category = r.optString("category"),
                body = r.optString("body"),
                status = r.optString("status", "new"),
                staffReply = r.str("staff_reply").orEmpty(),
                createdAt = java.time.OffsetDateTime.parse(r.getString("created_at")),
            )
        }
    }

    /** Full names by profile id, for the request list. */
    fun loadProfileNames(session: AuthSession): Map<String, String> {
        val rows = rest(session, "profiles?select=id,full_name")
        return (0 until rows.length()).associate { i ->
            val r = rows.getJSONObject(i)
            r.getString("id") to r.optString("full_name")
        }
    }

    /** Sets the status and the reply shown to the student (web `updateRequest`). */
    fun updateRequest(session: AuthSession, id: String, status: String, reply: String) {
        val body = JSONObject()
            .put("status", status)
            .put("staff_reply", reply.trim())
            .put("updated_at", java.time.Instant.now().toString())
            .toString()
        send(session, "/rest/v1/support_requests?id=eq.$id", "PATCH", body, "return=minimal")
    }

    // ---------- Staff announcements (admin, upbringing deputy) ----------

    /** Every stored announcement, in stored order. Staff see all of them. */
    fun loadStaffAnnouncements(session: AuthSession): List<StaffAnnouncement> {
        val list = announcementList(session)
        return (0 until list.length()).map { i ->
            val o = list.getJSONObject(i)
            val body = o.optJSONArray("body") ?: JSONArray()
            val classes = o.optJSONArray("classes") ?: JSONArray()
            StaffAnnouncement(
                id = o.optString("id"),
                title = o.optString("title"),
                summary = o.optString("summary"),
                body = (0 until body.length()).map { body.optString(it) },
                author = o.optString("author"),
                classes = (0 until classes.length()).map { classes.optString(it) },
                postedDaysAgo = o.optInt("daysAgo", 0),
            )
        }
    }

    /**
     * Publishes a new announcement ([id] null) or replaces one in place, like web `AnnounceForm`.
     * Saves the whole list because the school stores every announcement in one row.
     */
    fun saveAnnouncement(session: AuthSession, id: String?, daysAgo: Int, input: AnnouncementInput) {
        val item = JSONObject()
            .put("id", id ?: "ann-${System.currentTimeMillis()}")
            .put("title", input.title)
            .put("summary", input.paragraphs.first().take(120))
            .put("body", JSONArray(input.paragraphs))
            .put("tag", "اطلاعیه")
            .put("tone", "primary")
            .put("daysAgo", daysAgo)
            .put("author", "مدیر مدرسه")
            .put("unreadByDefault", true)
        if (input.classes.isNotEmpty()) item.put("classes", JSONArray(input.classes))
        val current = announcementList(session)
        val next = JSONArray()
        if (id == null) next.put(item)
        for (i in 0 until current.length()) {
            val o = current.getJSONObject(i)
            if (id != null && o.optString("id") == id) next.put(item) else next.put(o)
        }
        writeAnnouncements(session, next)
    }

    fun deleteAnnouncement(session: AuthSession, id: String) {
        val current = announcementList(session)
        val next = JSONArray()
        for (i in 0 until current.length()) {
            val o = current.getJSONObject(i)
            if (o.optString("id") != id) next.put(o)
        }
        writeAnnouncements(session, next)
    }

    /** Raw stored announcements. Kept as JSON so fields this app does not show survive a save. */
    private fun announcementList(session: AuthSession): JSONArray {
        val rows = rest(session, "class_content?select=value&key=eq.announcements")
        return rows.optJSONObject(0)?.optJSONArray("value") ?: JSONArray()
    }

    /** Writes the list back. RLS can block an update with no error, so the returned row count is checked (web `saveClassContent`). */
    private fun writeAnnouncements(session: AuthSession, value: JSONArray) {
        val body = JSONObject()
            .put("value", value)
            .put("updated_at", java.time.Instant.now().toString())
            .toString()
        val returned = send(session, "/rest/v1/class_content?key=eq.announcements", "PATCH", body, "return=representation")
        if (JSONArray(returned.ifBlank { "[]" }).length() == 0) throw AuthException(SAVE_ERROR)
    }

    // ---------- Staff attendance (admin, teachers) ----------

    /** Students only: staff accounts are removed with the staff_user_ids RPC, as the web app does. */
    fun loadStaffStudents(session: AuthSession): List<StaffStudent> {
        val staffIds = authed(session, "/rest/v1/rpc/staff_user_ids", "POST", "{}").use { res ->
            if (!res.isSuccessful) throw AuthException(LOAD_ERROR)
            JSONArray(res.body?.string().orEmpty().ifBlank { "[]" })
        }
        val staff = (0 until staffIds.length()).map { staffIds.optString(it) }.toMutableSet()
        staff.add(session.userId)
        val rows = rest(session, "profiles?select=id,full_name,class_name&order=full_name.asc")
        return (0 until rows.length()).map { i -> rows.getJSONObject(i) }
            .filter { it.getString("id") !in staff }
            .map { StaffStudent(it.getString("id"), it.optString("full_name"), it.str("class_name")?.trim()?.ifBlank { null }) }
    }

    /** Every attendance record, newest day first (web `fetchAttendance`). */
    fun loadAllAttendance(session: AuthSession): List<StaffAttendanceRow> {
        val rows = rest(session, "attendance?select=id,student_id,on_date,period,kind,excused&order=on_date.desc,period.asc")
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            StaffAttendanceRow(
                id = r.getString("id"),
                studentId = r.getString("student_id"),
                onDate = java.time.LocalDate.parse(r.getString("on_date")),
                period = r.optInt("period", 1),
                kind = r.optString("kind"),
                excused = r.optBoolean("excused", false),
            )
        }
    }

    fun saveAttendanceRecord(session: AuthSession, studentId: String, onDate: String, period: Int, kind: String, excused: Boolean) {
        val body = JSONObject()
            .put("student_id", studentId)
            .put("on_date", onDate)
            .put("period", period)
            .put("kind", kind)
            .put("excused", if (kind == "absent") excused else false)
            .put("created_by", session.userId)
            .toString()
        send(session, "/rest/v1/attendance", "POST", body, "return=minimal")
    }

    fun updateAttendanceRecord(session: AuthSession, id: String, kind: String, excused: Boolean) {
        val body = JSONObject()
            .put("kind", kind)
            .put("excused", if (kind == "absent") excused else false)
            .toString()
        send(session, "/rest/v1/attendance?id=eq.$id", "PATCH", body, "return=minimal")
    }

    fun deleteAttendanceRecord(session: AuthSession, id: String) {
        send(session, "/rest/v1/attendance?id=eq.$id", "DELETE", null, null)
    }

    /** Sets a student's class (admin only, database rule). Null clears it. */
    fun setStudentClassCode(session: AuthSession, studentId: String, code: String?) {
        val body = JSONObject().put("class_name", code ?: JSONObject.NULL).toString()
        send(session, "/rest/v1/profiles?id=eq.$studentId", "PATCH", body, "return=minimal")
    }

    // ---------- Staff grades (admin, education deputy) ----------

    /** Every grade row of every student, for class averages. RLS limits this to staff. */
    fun loadAllGrades(session: AuthSession): List<StaffGrade> {
        val rows = rest(session, "grades?select=student_id,subject_id,score,max")
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            StaffGrade(r.getString("student_id"), r.optDouble("score", 0.0), r.optDouble("max", 0.0), r.optString("subject_id"))
        }
    }

    // ---------- Staff grades and points for one student (admin, teacher, deputies) ----------

    fun loadGradesOf(session: AuthSession, studentId: String): List<GradeRow> {
        val rows = rest(session, "grades?select=id,subject_id,score,max,title,kind,given_on&student_id=eq.$studentId&order=given_on.asc,id.asc")
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            GradeRow(
                id = r.getString("id"),
                subjectId = r.getString("subject_id"),
                score = r.getDouble("score"),
                max = r.getDouble("max"),
                title = r.str("title"),
                kind = r.str("kind"),
                givenOn = java.time.LocalDate.parse(r.getString("given_on")),
            )
        }
    }

    /** Creates a grade when [id] is null, otherwise updates it (web `saveGrade`). */
    fun saveGradeRow(session: AuthSession, id: String?, studentId: String, input: GradeInput) {
        val row = JSONObject()
            .put("kind", input.kind)
            .put("student_id", studentId)
            .put("subject_id", input.subjectId)
            .put("score", input.score)
            .put("max", input.max)
            .put("title", input.title.trim().ifEmpty { JSONObject.NULL })
            .put("given_on", input.givenOn)
        if (id != null) {
            send(session, "/rest/v1/grades?id=eq.$id", "PATCH", row.toString(), "return=minimal")
        } else {
            row.put("created_by", session.userId)
            send(session, "/rest/v1/grades", "POST", row.toString(), "return=minimal")
        }
    }

    fun deleteGradeRow(session: AuthSession, id: String) {
        send(session, "/rest/v1/grades?id=eq.$id", "DELETE", null, null)
    }

    fun loadPointsOf(session: AuthSession, studentId: String): List<PointRow> {
        val rows = rest(session, "points?select=id,delta,reason,subject_id,given_on&student_id=eq.$studentId&order=given_on.desc,id.desc")
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            PointRow(
                id = r.getString("id"),
                delta = r.getInt("delta"),
                reason = r.str("reason").orEmpty(),
                subjectId = r.str("subject_id"),
                givenOn = java.time.LocalDate.parse(r.getString("given_on")),
            )
        }
    }

    /** Creates a point event when [id] is null, otherwise updates it (web `savePoint`). A null subject means school points. */
    fun savePointRow(session: AuthSession, id: String?, studentId: String, delta: Int, reason: String, subjectId: String?, givenOn: String) {
        val row = JSONObject()
            .put("student_id", studentId)
            .put("delta", delta)
            .put("reason", reason.trim())
            .put("subject_id", subjectId ?: JSONObject.NULL)
            .put("given_on", givenOn)
        if (id != null) {
            send(session, "/rest/v1/points?id=eq.$id", "PATCH", row.toString(), "return=minimal")
        } else {
            row.put("created_by", session.userId)
            send(session, "/rest/v1/points", "POST", row.toString(), "return=minimal")
        }
    }

    fun deletePointRow(session: AuthSession, id: String) {
        send(session, "/rest/v1/points?id=eq.$id", "DELETE", null, null)
    }

    // ---------- Staff study monitor (admin, education and upbringing deputies) ----------

    /** Study reports of every student for one day (web `fetchStudyDayForAll`). RLS decides what each account may read. */
    fun loadStudyDayForAll(session: AuthSession, day: String): Map<String, StudyDay> {
        val days = rest(session, "study_days?select=user_id&day=eq.$day")
        val hours = rest(session, "study_hours?select=user_id,subject_id,hours&day=eq.$day")
        val out = linkedMapOf<String, Pair<Boolean, MutableMap<String, Double>>>()
        for (i in 0 until days.length()) out[days.getJSONObject(i).getString("user_id")] = true to mutableMapOf()
        for (i in 0 until hours.length()) {
            val r = hours.getJSONObject(i)
            val entry = out.getOrPut(r.getString("user_id")) { false to mutableMapOf() }
            entry.second[r.getString("subject_id")] = r.optDouble("hours", 0.0)
        }
        return out.mapValues { (_, v) -> StudyDay(submitted = v.first, hours = v.second.toMap()) }
    }

    // ---------- Student profiles (admin and deputies) ----------

    /** Contact columns of `student_contacts` (web `CONTACT_KEYS`). */
    val CONTACT_KEYS = listOf(
        "birth_date", "gender", "home_address", "home_phone", "student_phone",
        "father_name", "father_national_code", "father_job", "father_mobile", "father_work_phone",
        "mother_name", "mother_national_code", "mother_job", "mother_mobile", "mother_work_phone",
        "insurance", "chronic_condition", "staff_note",
    )

    /** Profile, national code, contacts and the latest 40 changes of one student. */
    fun loadStudentDetail(session: AuthSession, studentId: String): StaffStudentDetail {
        val profile = rest(session, "profiles?select=id,full_name,grade,class_name&id=eq.$studentId").optJSONObject(0)
            ?: throw AuthException(LOAD_ERROR)
        val identity = rest(session, "student_identity?select=national_code&user_id=eq.$studentId").optJSONObject(0)
        val contacts = rest(session, "student_contacts?select=${CONTACT_KEYS.joinToString(",")}&user_id=eq.$studentId").optJSONObject(0)
        val changes = rest(
            session,
            "student_change_log?select=id,action,changed_fields,changed_at&student_id=eq.$studentId&order=changed_at.desc&limit=40",
        )
        return StaffStudentDetail(
            id = profile.getString("id"),
            fullName = profile.optString("full_name"),
            grade = profile.str("grade"),
            className = profile.str("class_name"),
            nationalCode = identity?.str("national_code"),
            contacts = CONTACT_KEYS.associateWith { contacts?.str(it).orEmpty() },
            changes = (0 until changes.length()).map { i ->
                val c = changes.getJSONObject(i)
                val fields = c.optJSONArray("changed_fields") ?: JSONArray()
                StaffStudentChange(
                    id = c.getString("id"),
                    action = c.optString("action"),
                    changedFields = (0 until fields.length()).map { fields.optString(it) },
                    changedAt = java.time.OffsetDateTime.parse(c.getString("changed_at")),
                )
            },
        )
    }

    /** Saves the contact details; empty strings are stored as null. */
    fun saveContacts(session: AuthSession, studentId: String, values: Map<String, String>) {
        val row = JSONObject().put("user_id", studentId)
        for (k in CONTACT_KEYS) {
            val v = values[k]?.trim().orEmpty()
            row.put(k, if (v.isEmpty()) JSONObject.NULL else v)
        }
        send(session, "/rest/v1/student_contacts?on_conflict=user_id", "POST", row.toString(), "resolution=merge-duplicates,return=minimal")
    }

    /** Saves the national code, which must be unique across students. */
    fun saveNationalCode(session: AuthSession, studentId: String, nationalCode: String) {
        val body = JSONObject().put("user_id", studentId).put("national_code", nationalCode).toString()
        val (status, text) = rawRequest(session, "/rest/v1/student_identity?on_conflict=user_id", "POST", body, "resolution=merge-duplicates,return=minimal")
        if (status in 200..299) return
        if (text.contains("23505")) throw AuthException(tr("این کد ملی قبلاً برای دانش‌آموز دیگری ثبت شده است.", "This national ID is already registered for another student."))
        throw AuthException(tr("ذخیرهٔ کد ملی انجام نشد.", "Could not save the national ID."))
    }

    /** Saves grade and class through the database function (admin and deputies). */
    fun saveGradeAndClass(session: AuthSession, studentId: String, grade: String?, className: String?) {
        val body = JSONObject()
            .put("p_student", studentId)
            .put("p_grade", grade ?: JSONObject.NULL)
            .put("p_class", className ?: JSONObject.NULL)
            .toString()
        send(session, "/rest/v1/rpc/staff_update_student", "POST", body, null)
    }

    /** Creates the account, profile and details through the create-student function. Throws [AuthException] with a Persian message. */
    fun createStudent(session: AuthSession, fields: Map<String, String>): CreatedStudent {
        val body = JSONObject()
        for ((k, v) in fields) body.put(k, v)
        val (status, text) = rawRequest(session, "/functions/v1/create-student", "POST", body.toString(), null)
        if (status !in 200..299) {
            val code = runCatching { JSONObject(text).optString("error") }.getOrDefault("")
            throw AuthException(CREATE_MESSAGES[code] ?: tr("ثبت دانش‌آموز انجام نشد. دوباره امتحان کنید.", "Could not add the student. Try again."))
        }
        val res = JSONObject(text)
        val username = res.optString("username")
        val password = res.optString("temporary_password")
        if (!res.optBoolean("ok") || username.isEmpty() || password.isEmpty()) throw AuthException(tr("پاسخ سرور نامعتبر بود.", "Invalid server response."))
        return CreatedStudent(username, password)
    }

    private val CREATE_MESSAGES get() = mapOf(
        "duplicate_national_code" to tr("این کد ملی قبلاً ثبت شده است.", "This national ID is already registered."),
        "duplicate_username" to tr("این کد ملی قبلاً ثبت شده است.", "This national ID is already registered."),
        "missing_fields" to tr("فیلدهای الزامی را کامل کنید.", "Fill in the required fields."),
        "invalid_national_code" to tr("کد ملی باید ۱۰ رقم باشد.", "The national ID must be 10 digits."),
        "invalid_birth_date" to tr("تاریخ تولد معتبر نیست.", "Invalid date of birth."),
        "forbidden" to tr("این کار فقط برای مدیر و معاون است.", "This action is for the principal and deputy only."),
        "unauthorized" to tr("ورود دوباره لازم است.", "Please sign in again."),
    )

    /** Sends a request and returns the status code and body, without throwing on HTTP errors. */
    private fun rawRequest(session: AuthSession, path: String, method: String, body: String?, prefer: String?): Pair<Int, String> {
        val builder = Request.Builder()
            .url("${AppConfig.SUPABASE_URL}$path")
            .header("apikey", AppConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
            .method(method, body?.toRequestBody(jsonType))
        if (prefer != null) builder.header("Prefer", prefer)
        return http.newCall(builder.build()).execute().use { res -> res.code to res.body?.string().orEmpty() }
    }

    // ---------- Exam schedules (admin and deputies) ----------

    /** Every exam schedule, for staff. Unlike [loadExamSchedules], this ignores the class filter (RLS limits staff only by role). */
    fun loadAllExamSchedules(session: AuthSession): List<ExamSchedule> {
        val rows = rest(
            session,
            "exam_schedules?select=id,kind,kind_label,classes,notes,created_at,exam_items(exam_date,book,lesson_from,lesson_to,position)&order=created_at.desc",
        )
        return (0 until rows.length()).map { i ->
            val r = rows.getJSONObject(i)
            val classes = r.optJSONArray("classes") ?: JSONArray()
            val list = r.optJSONArray("exam_items") ?: JSONArray()
            val items = (0 until list.length()).map { j -> list.getJSONObject(j) }
                .sortedWith(compareBy<JSONObject> { it.optInt("position", 0) }.thenBy { it.optString("exam_date") })
                .map {
                    ExamItem(
                        date = java.time.LocalDate.parse(it.getString("exam_date")),
                        book = it.optString("book"),
                        lessonFrom = it.optInt("lesson_from", 0),
                        lessonTo = it.optInt("lesson_to", 0),
                    )
                }
            ExamSchedule(
                id = r.getString("id"),
                kind = r.optString("kind"),
                kindLabel = r.optString("kind_label"),
                classes = (0 until classes.length()).map { classes.optString(it) },
                notes = r.optString("notes"),
                items = items,
            )
        }
    }

    /**
     * Creates a schedule ([id] null) or rewrites one, like web `saveExamSchedule` / `updateExamSchedule`.
     * Rows are written as a set; if the rows fail on create, the new schedule is removed again.
     */
    fun saveExamSchedule(session: AuthSession, id: String?, input: StaffExamInput) {
        val head = JSONObject()
            .put("kind", input.kind)
            .put("kind_label", input.kindLabel)
            .put("classes", JSONArray(input.classes))
            .put("notes", input.notes)
        val rowsJson = JSONArray()
        input.items.forEachIndexed { idx, item ->
            rowsJson.put(
                JSONObject()
                    .put("exam_date", item.date.toString())
                    .put("book", item.book)
                    .put("lesson_from", item.lessonFrom)
                    .put("lesson_to", item.lessonTo)
                    .put("position", idx),
            )
        }
        if (id == null) {
            val created = JSONArray(send(session, "/rest/v1/exam_schedules?select=id", "POST", head.toString(), "return=representation"))
            val newId = created.getJSONObject(0).getString("id")
            try {
                sendRows(session, newId, rowsJson)
            } catch (e: AuthException) {
                runCatching { send(session, "/rest/v1/exam_schedules?id=eq.$newId", "DELETE", null, "return=minimal") }
                throw e
            }
        } else {
            send(session, "/rest/v1/exam_schedules?id=eq.$id", "PATCH", head.toString(), "return=minimal")
            send(session, "/rest/v1/exam_items?schedule_id=eq.$id", "DELETE", null, "return=minimal")
            sendRows(session, id, rowsJson)
        }
    }

    private fun sendRows(session: AuthSession, scheduleId: String, rows: JSONArray) {
        for (i in 0 until rows.length()) rows.getJSONObject(i).put("schedule_id", scheduleId)
        send(session, "/rest/v1/exam_items", "POST", rows.toString(), "return=minimal")
    }

    fun deleteExamSchedule(session: AuthSession, id: String) {
        send(session, "/rest/v1/exam_schedules?id=eq.$id", "DELETE", null, "return=minimal")
    }

    /**
     * Saves one class's weekly timetable (`timetable:<code>`), like web `saveClassTimetable`.
     * Updates an existing row only; RLS can block with no error, so the returned row count decides.
     */
    fun saveClassTimetable(session: AuthSession, classCode: String, days: List<List<TimetableSlot>>) {
        val value = JSONArray()
        for (day in days) {
            val periods = JSONArray()
            for (slot in day) {
                periods.put(
                    if (slot.isSplit) {
                        JSONObject().put("split", JSONArray(slot.halves.map { lessonJson(it) }))
                    } else {
                        lessonJson(slot.halves.first())
                    },
                )
            }
            value.put(periods)
        }
        val body = JSONObject()
            .put("value", value)
            .put("updated_at", java.time.Instant.now().toString())
            .toString()
        val returned = send(session, "/rest/v1/class_content?key=eq.timetable%3A$classCode", "PATCH", body, "return=representation")
        if (JSONArray(returned.ifBlank { "[]" }).length() == 0) throw AuthException(SAVE_ERROR)
    }

    private fun lessonJson(l: TimetableLesson): JSONObject = JSONObject()
        .put("subjectId", l.subjectId)
        .put("topic", l.topic.trim())
        .apply { l.teacher?.trim()?.takeIf { it.isNotEmpty() }?.let { put("teacher", it) } }
        .apply { l.note?.trim()?.takeIf { it.isNotEmpty() }?.let { put("note", it) } }

    // ---------- Helpers ----------

    private fun authed(session: AuthSession, path: String, method: String, body: String?): okhttp3.Response {
        val builder = Request.Builder()
            .url("${AppConfig.SUPABASE_URL}$path")
            .header("apikey", AppConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer ${session.accessToken}")
        when (method) {
            "POST" -> builder.post((body ?: "{}").toRequestBody(jsonType))
            else -> builder.get()
        }
        return http.newCall(builder.build()).execute()
    }

    private fun JSONObject.str(key: String): String? =
        if (has(key) && !isNull(key)) getString(key) else null
}
