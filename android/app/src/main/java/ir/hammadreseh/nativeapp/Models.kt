package ir.hammadreseh.nativeapp

enum class Role { STUDENT, TEACHER, DEPUTY, ADMIN }

data class AuthSession(
    val userId: String,
    val accessToken: String,
    val refreshToken: String,
    val expiresAtMillis: Long,
)

data class Profile(val fullName: String, val className: String)

data class AccountInfo(
    val role: Role,
    val subjectId: String?,
    val deputyKind: String?,
    val profile: Profile,
    val passwordSuggested: Boolean,
)

class AuthException(message: String) : Exception(message)

/** A homework item from the `homework` table (the same rows the web app reads). */
data class Homework(
    val id: String,
    val subjectId: String,
    val title: String,
    val description: String,
    val priority: String,
    val steps: List<String>,
    val attachmentName: String?,
    val attachmentKind: String?,
    val attachmentSize: String?,
    val assignedAt: java.time.OffsetDateTime,
    val dueAt: java.time.OffsetDateTime,
    /** A personal reminder made on this device. It is never sent to the teacher. */
    val personal: Boolean = false,
)

/**
 * The student's own progress for one homework item, stored in `homework_progress`.
 * Teachers can read these rows too, so the done state, steps and note are shared on purpose.
 */
data class HomeworkProgress(
    val done: Boolean,
    val doneAt: String?,
    val note: String,
    val stepsDone: List<Int>,
)

/** One graded assessment from the `grades` table (only the student's own rows, through RLS). */
data class GradeRow(
    val id: String,
    val subjectId: String,
    val score: Double,
    val max: Double,
    val title: String?,
    val kind: String?,
    val givenOn: java.time.LocalDate,
)

/** One point event from the `points` table. Positive and negative deltas are both kept. */
data class PointRow(
    val id: String,
    val delta: Int,
    val reason: String,
    val subjectId: String?,
    val givenOn: java.time.LocalDate,
)

/** One attendance event (late or absent) from the `attendance` table. Present days are not stored. */
data class AttendanceRow(
    val id: String,
    val onDate: java.time.LocalDate,
    val period: Int,
    val kind: String,
    val excused: Boolean,
    val note: String?,
)

/** One lesson of the class timetable. `teacher` is null when the subject's default teacher applies. */
data class TimetableLesson(
    val subjectId: String,
    val topic: String,
    val note: String?,
    val teacher: String?,
)

/** A period (one lesson) or a period split into two half-periods (`halves` has two items). */
data class TimetableSlot(val halves: List<TimetableLesson>) {
    val isSplit: Boolean get() = halves.size == 2
}

/** A school announcement stored in `class_content` (key `announcements`). */
data class Announcement(
    val id: String,
    val title: String,
    val summary: String,
    val body: List<String>,
    val tag: String,
    val tone: String,
    val postedDaysAgo: Int,
    val author: String,
    val pinned: Boolean,
    val classes: List<String>,
    val eventDate: java.time.LocalDate?,
    val unreadByDefault: Boolean = false,
)

/** One row of an exam schedule: a date, a book and a lesson range. */
data class ExamItem(
    val date: java.time.LocalDate,
    val book: String,
    val lessonFrom: Int,
    val lessonTo: Int,
)

/** An exam schedule (برنامهٔ امتحانی). Empty [classes] means every class. */
data class ExamSchedule(
    val id: String,
    val kind: String,
    val kindLabel: String,
    val classes: List<String>,
    val notes: String,
    val items: List<ExamItem>,
)

/** Form values for a homework row written by staff (teacher, upbringing deputy, admin). Matches web `HomeworkInput`. */
data class StaffHomeworkInput(
    val subjectId: String,
    val title: String,
    val description: String,
    val priority: String,
    val steps: List<String>,
    /** Local calendar date, yyyy-MM-dd. */
    val dueDate: String,
    /** Local time, HH:mm. */
    val dueTime: String,
)

/** A request from any student, as staff see it (web `SupportRequest` with the student id). */
data class StaffRequest(
    val id: String,
    val studentId: String,
    val category: String,
    val body: String,
    val status: String,
    val staffReply: String,
    val createdAt: java.time.OffsetDateTime,
)

/** One announcement as stored in `class_content` (web `Announcement`). */
data class StaffAnnouncement(
    val id: String,
    val title: String,
    val summary: String,
    val body: List<String>,
    val author: String,
    val classes: List<String>,
    val postedDaysAgo: Int,
)

/** Form values for an announcement. [classes] empty means every class. */
data class AnnouncementInput(
    val title: String,
    val paragraphs: List<String>,
    val classes: List<String>,
)

/** A student as staff see the class list (web `StudentListItem`). [className] is the stored code, or null. */
data class StaffStudent(val id: String, val fullName: String, val className: String?)

/** One attendance record for any student, as staff see it (web `AttendanceRow` with the student id). */
data class StaffAttendanceRow(
    val id: String,
    val studentId: String,
    val onDate: java.time.LocalDate,
    val period: Int,
    val kind: String,
    val excused: Boolean,
)

/** A grade row for averages across all students (web `GradeRecord`, only the fields the class report needs). */
data class StaffGrade(val studentId: String, val score: Double, val max: Double, val subjectId: String = "")

/** Form values for a grade (web `GradeInput`). [kind] is the stored key, e.g. "exam". */
data class GradeInput(
    val subjectId: String,
    val score: Double,
    val max: Double,
    val title: String,
    val kind: String,
    val givenOn: String,
)

/** One change-history row of a student (web `ChangeEntry`). */
data class StaffStudentChange(
    val id: String,
    val action: String,
    val changedFields: List<String>,
    val changedAt: java.time.OffsetDateTime,
)

/** A student's full profile for staff (web `StudentDetail`). Contact values are "" when empty. */
data class StaffStudentDetail(
    val id: String,
    val fullName: String,
    val grade: String?,
    val className: String?,
    val nationalCode: String?,
    val contacts: Map<String, String>,
    val changes: List<StaffStudentChange>,
)

/** Account created by the create-student function. The temporary password is shown once. */
data class CreatedStudent(val username: String, val temporaryPassword: String)

/** Form values for an exam schedule written by staff (web `ExamInput`). Empty [classes] means every class. */
data class StaffExamInput(
    val kind: String,
    val kindLabel: String,
    val classes: List<String>,
    val notes: String,
    val items: List<ExamItem>,
)
