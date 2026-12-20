package ir.hammadreseh.nativeapp

import java.util.Locale

/** The student's answer about the advisor's access to their data. `decided = false` means not answered yet. */
data class AdvisorConsent(val decided: Boolean, val allowed: Boolean)

/**
 * Builds the anonymous summary sent to the advisor. Same content as `buildSummary` in the web app:
 * no name, no student code, no school identifiers.
 */
object AdvisorSummary {
    fun build(hoursBySubject: Map<String, Double>, grades: List<GradeRow>, points: List<PointRow>): String {
        val lines = mutableListOf<String>()
        val total = hoursBySubject.values.sum()
        lines += tr("میزان مطالعهٔ این هفته: ${fmt(total)} ساعت", "Study time this week: ${fmt(total)} hours")
        for ((id, h) in hoursBySubject) lines += tr("- ${Subjects.name(id)}: ${fmt(h)} ساعت", "- ${Subjects.name(id)}: ${fmt(h)} hours")
        if (hoursBySubject.isEmpty()) lines += tr("- ثبت مطالعه برای این هفته وجود ندارد.", "- No study has been logged for this week.")

        lines += tr("نمرات ثبت‌شده:", "Recorded grades:")
        for ((subject, items) in grades.groupBy { it.subjectId }) {
            val avg = items.map { if (it.max > 0) it.score / it.max * 20.0 else 0.0 }.average()
            lines += tr("- ${Subjects.name(subject)}: میانگین ${String.format(Locale.ENGLISH, "%.1f", avg)} از ۲۰ (${items.size} نمره)", "- ${Subjects.name(subject)}: average ${String.format(Locale.ENGLISH, "%.1f", avg)} out of 20 (${items.size} grades)")
        }

        lines += tr("مجموع امتیازها: ${points.sumOf { it.delta }}", "Total points: ${points.sumOf { it.delta }}")
        for (p in points.take(5)) {
            val sign = if (p.delta > 0) "+" else ""
            lines += "- ${p.reason} ($sign${p.delta})"
        }
        return lines.joinToString("\n")
    }

    private fun fmt(d: Double): String = if (d % 1.0 == 0.0) d.toLong().toString() else String.format(Locale.ENGLISH, "%.1f", d)
}
