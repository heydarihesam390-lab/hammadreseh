package ir.hammadreseh.nativeapp

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import android.webkit.WebViewClient
import ir.hammadreseh.nativeapp.ui.classLabel
import java.time.LocalDate
import java.util.Locale

/**
 * Printable reports (web `StudentReport` and `ClassReport`).
 * The report is rendered as HTML in a WebView and sent to the system print dialog (PrintManager).
 */
object PrintReports {
    /** Keeps the WebView alive until the print adapter has been handed over. */
    private var keepAlive: WebView? = null

    fun printHtml(context: Context, jobName: String, html: String) {
        Handler(Looper.getMainLooper()).post {
            val view = WebView(context.applicationContext)
            view.settings.javaScriptEnabled = false
            keepAlive = view
            view.webViewClient = object : WebViewClient() {
                override fun onPageFinished(v: WebView, url: String?) {
                    val pm = context.getSystemService(Context.PRINT_SERVICE) as PrintManager
                    pm.print(jobName, v.createPrintDocumentAdapter(jobName), PrintAttributes.Builder().build())
                    keepAlive = null
                }
            }
            view.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
        }
    }

    fun esc(s: String): String = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

    private fun num(n: Int): String = (if (n > 0) "+" else "") + n.toString().fa()
    private fun dec(d: Double): String = String.format(Locale.ENGLISH, "%.1f", d).fa()

    private fun page(title: String, body: String): String {
        val dir = if (isEnglish) "ltr" else "rtl"
        val lang = if (isEnglish) "en" else "fa"
        return """<!DOCTYPE html><html lang="$lang" dir="$dir"><head><meta charset="utf-8">
<style>
body{font-family:sans-serif;margin:0;padding:24px;color:#111;font-size:13px}
h1{font-size:20px;margin:0 0 6px} h2{font-size:15px;margin:18px 0 6px}
p{margin:2px 0} .note{color:#555;font-size:11px}
table{width:100%;border-collapse:collapse;margin-top:4px}
th,td{border:1px solid #bbb;padding:5px 6px;text-align:${if (isEnglish) "left" else "right"};vertical-align:top}
th{background:#eee;font-weight:600}
</style><title>${esc(title)}</title></head><body>$body</body></html>"""
    }

    /** Full status report of one student (web `StudentReport`). */
    fun studentHtml(
        name: String,
        className: String?,
        overall: Double?,
        grades: List<GradeRow>,
        points: List<PointRow>,
        attendance: List<AttendanceRow>,
        rankOf: (String) -> SubjectRank?,
    ): String {
        val disc = disciplineSummary(points)
        val att = statusAttendance(attendance)
        val subjects = grades.map { it.subjectId }.distinct()
        val none = tr("—", "—")
        val sb = StringBuilder()
        val printed = LocalDate.now()
        sb.append("<h1>").append(esc(tr("گزارش وضعیت دانش‌آموز", "Student status report"))).append("</h1>")
        sb.append("<p>").append(esc(tr("نام", "Name"))).append(": ").append(esc(name))
            .append(" • ").append(esc(tr("کلاس", "Class"))).append(": ")
            .append(esc(className?.let { classLabelOf(it) } ?: tr("بدون کلاس", "No class"))).append("</p>")
        sb.append("<p>").append(esc(tr("تاریخ چاپ", "Printed"))).append(": ").append(esc(Jalali.full(printed))).append("</p>")
        sb.append("<p class=\"note\">").append(esc(tr("معدل‌ها از میانگین نمره‌ها در مقیاس ۲۰ محاسبه شده‌اند.", "Averages are calculated from grades on a 20-point scale."))).append("</p>")

        sb.append("<h2>").append(esc(tr("خلاصه", "Summary"))).append("</h2><table><tbody>")
        sb.append(row4(tr("امتیاز کل", "Total points"), disc.total.toString().fa(), tr("معدل کل (از ۲۰)", "Overall average (out of 20)"), overall?.let { dec(it) } ?: none))
        sb.append(row4(tr("امتیاز مثبت", "Positive points"), disc.positive.toString().fa(), tr("تعداد نمره‌ها", "Number of grades"), grades.size.toString().fa()))
        sb.append(row4(tr("امتیاز منفی", "Negative points"), disc.negative.toString().fa(), tr("تعداد درس‌ها", "Number of subjects"), subjects.size.toString().fa()))
        sb.append(row4(tr("تاخیر", "Late"), att.late.toString().fa(), tr("غیبت موجه", "Excused absence"), att.excusedAbsent.toString().fa()))
        sb.append(row4(tr("غیبت ناموجه", "Unexcused absence"), att.unexcusedAbsent.toString().fa(), tr("تعداد ثبت‌های انضباطی", "Discipline entries"), points.size.toString().fa()))
        sb.append("</tbody></table>")

        sb.append("<h2>").append(esc(tr("وضعیت درسی", "Academic status"))).append("</h2>")
        if (subjects.isEmpty()) {
            sb.append("<p>").append(esc(tr("هنوز نمره‌ای ثبت نشده است.", "No grades recorded yet."))).append("</p>")
        } else {
            sb.append("<table><thead><tr>")
            listOf(
                tr("درس", "Subject"), tr("تعداد نمره", "Grades"), tr("معدل (از ۲۰)", "Average (out of 20)"),
                tr("بالاترین (از ۲۰)", "Highest (out of 20)"), tr("پایین‌ترین (از ۲۰)", "Lowest (out of 20)"), tr("رتبه در درس", "Rank in subject"),
            ).forEach { sb.append("<th>").append(esc(it)).append("</th>") }
            sb.append("</tr></thead><tbody>")
            subjects.forEach { sid ->
                val mine = grades.filter { it.subjectId == sid }
                val avg = subjectAverage(grades, sid)
                val values = mine.map { gradeTo20(it) }
                val rank = rankOf(sid)
                sb.append("<tr><td>").append(esc(Subjects.name(sid))).append("</td>")
                sb.append("<td>").append(mine.size.toString().fa()).append("</td>")
                sb.append("<td>").append(avg?.let { dec(it) } ?: none).append("</td>")
                sb.append("<td>").append(values.maxOrNull()?.let { dec(it) } ?: none).append("</td>")
                sb.append("<td>").append(values.minOrNull()?.let { dec(it) } ?: none).append("</td>")
                sb.append("<td>").append(rank?.let { "${it.rank.toString().fa()} " + tr("از", "of") + " ${it.of.toString().fa()}" } ?: none).append("</td></tr>")
            }
            sb.append("</tbody></table>")
        }

        sb.append("<h2>").append(esc(tr("امتیازات انضباطی", "Discipline points"))).append("</h2>")
        if (points.isEmpty()) {
            sb.append("<p>").append(esc(tr("امتیازی ثبت نشده است.", "No points recorded."))).append("</p>")
        } else {
            sb.append("<table><thead><tr><th>").append(esc(tr("تاریخ", "Date"))).append("</th><th>")
                .append(esc(tr("درس", "Subject"))).append("</th><th>").append(esc(tr("شرح", "Reason"))).append("</th><th>")
                .append(esc(tr("امتیاز", "Points"))).append("</th></tr></thead><tbody>")
            points.sortedByDescending { it.givenOn }.forEach { p ->
                sb.append("<tr><td>").append(esc(Jalali.full(p.givenOn))).append("</td><td>")
                    .append(esc(p.subjectId?.let { Subjects.name(it) } ?: tr("مدرسه", "School"))).append("</td><td>")
                    .append(esc(p.reason)).append("</td><td>").append(num(p.delta)).append("</td></tr>")
            }
            sb.append("</tbody></table>")
        }

        sb.append("<h2>").append(esc(tr("تاخیر و غیبت", "Lateness and absence"))).append("</h2>")
        if (attendance.isEmpty()) {
            sb.append("<p>").append(esc(tr("تاخیر یا غیبتی ثبت نشده است.", "No lateness or absence recorded."))).append("</p>")
        } else {
            sb.append("<table><thead><tr><th>").append(esc(tr("تاریخ", "Date"))).append("</th><th>")
                .append(esc(tr("زنگ", "Period"))).append("</th><th>").append(esc(tr("نوع", "Type"))).append("</th><th>")
                .append(esc(tr("یادداشت", "Note"))).append("</th></tr></thead><tbody>")
            attendance.sortedByDescending { it.onDate }.forEach { r ->
                val kind = when {
                    r.kind == "late" -> tr("تاخیر", "Late")
                    r.excused -> tr("غیبت موجه", "Excused absence")
                    else -> tr("غیبت ناموجه", "Unexcused absence")
                }
                val where = if (r.period == 0) tr("کل روز", "Full day") else tr("زنگ ${r.period}", "Period ${r.period}").fa()
                sb.append("<tr><td>").append(esc(Jalali.full(r.onDate))).append("</td><td>").append(esc(where))
                    .append("</td><td>").append(esc(kind)).append("</td><td>").append(esc(r.note ?: "")).append("</td></tr>")
            }
            sb.append("</tbody></table>")
        }
        return page(tr("گزارش وضعیت دانش‌آموز", "Student status report"), sb.toString())
    }

    /** Class averages list (web `ClassReport`). `rows` is already sorted by the screen. */
    fun classHtml(classLabel: String, rows: List<Pair<String, Double?>>): String {
        val sb = StringBuilder()
        sb.append("<h1>").append(esc(tr("گزارش کلاس", "Class report"))).append("</h1>")
        sb.append("<p>").append(esc(tr("کلاس", "Class"))).append(": ").append(esc(classLabel))
            .append(" • ").append(esc(tr("تاریخ چاپ", "Printed"))).append(": ").append(esc(Jalali.full(LocalDate.now()))).append("</p>")
        sb.append("<p class=\"note\">").append(esc(tr("معدل از میانگین نمره‌ها در مقیاس ۲۰ محاسبه شده است.", "Averages are calculated from grades on a 20-point scale."))).append("</p>")
        sb.append("<table><thead><tr><th>#</th><th>").append(esc(tr("نام", "Name"))).append("</th><th>")
            .append(esc(tr("معدل (از ۲۰)", "Average (out of 20)"))).append("</th></tr></thead><tbody>")
        rows.forEachIndexed { i, (name, avg) ->
            sb.append("<tr><td>").append((i + 1).toString().fa()).append("</td><td>").append(esc(name))
                .append("</td><td>").append(avg?.let { dec(it) } ?: "—").append("</td></tr>")
        }
        sb.append("</tbody></table>")
        return page(tr("گزارش کلاس", "Class report"), sb.toString())
    }

    private fun row4(a: String, b: String, c: String, d: String): String =
        "<tr><th>${esc(a)}</th><td>${esc(b)}</td><th>${esc(c)}</th><td>${esc(d)}</td></tr>"

    private fun classLabelOf(code: String): String = classLabel(code)
}
