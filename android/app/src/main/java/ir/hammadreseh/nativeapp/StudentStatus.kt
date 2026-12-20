package ir.hammadreseh.nativeapp

/**
 * Pure calculations for the student status page (web `lib/studentStatus.ts`).
 * Every grade is normalised to a 20-point scale before averaging.
 */

data class DisciplineSummary(val positive: Int, val negative: Int, val total: Int)

fun disciplineSummary(points: List<PointRow>): DisciplineSummary {
    var positive = 0
    var negative = 0
    for (p in points) {
        if (p.delta > 0) positive += p.delta else negative += -p.delta
    }
    return DisciplineSummary(positive, negative, positive - negative)
}

data class StatusAttendance(val late: Int, val excusedAbsent: Int, val unexcusedAbsent: Int)

fun statusAttendance(rows: List<AttendanceRow>): StatusAttendance {
    var late = 0
    var excused = 0
    var unexcused = 0
    for (r in rows) {
        when {
            r.kind == "late" -> late++
            r.excused -> excused++
            else -> unexcused++
        }
    }
    return StatusAttendance(late, excused, unexcused)
}

fun gradeTo20(g: GradeRow): Double = if (g.max > 0) g.score / g.max * 20 else 0.0

/** Average of every grade (20-point scale), or null when there are none. */
fun overallAverage(grades: List<GradeRow>): Double? =
    if (grades.isEmpty()) null else grades.map { gradeTo20(it) }.average()

/** Average of one subject (20-point scale), or null when there are no grades in it. */
fun subjectAverage(grades: List<GradeRow>, subjectId: String): Double? =
    grades.filter { it.subjectId == subjectId }.map { gradeTo20(it) }.let { if (it.isEmpty()) null else it.average() }

/** Rank of one student in a subject by average (20-point scale), like web `subjectRank`. Null when the student has no grade in it. */
data class SubjectRank(val rank: Int, val of: Int)

fun subjectRankOf(allGrades: List<StaffGrade>, subjectId: String, studentId: String): SubjectRank? {
    val averages = allGrades.filter { it.subjectId == subjectId && it.max > 0 }
        .groupBy { it.studentId }
        .mapValues { (_, xs) -> xs.map { it.score / it.max * 20 }.average() }
    val mine = averages[studentId] ?: return null
    return SubjectRank(1 + averages.values.count { it > mine + 1e-9 }, averages.size)
}
