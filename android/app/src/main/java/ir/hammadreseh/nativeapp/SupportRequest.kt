package ir.hammadreseh.nativeapp

import java.time.OffsetDateTime

/** A student's request to the school (درخواست). Labels match `src/lib/examsRequests.ts` in the web app. */
data class SupportRequest(
    val id: String,
    val category: String,
    val body: String,
    val status: String,
    val staffReply: String,
    val createdAt: OffsetDateTime,
)

object RequestLabels {
    val categories: List<Pair<String, String>> get() = listOf(
        "education" to tr("آموزشی", "Academic"),
        "discipline" to tr("انضباطی", "Discipline"),
        "facilities" to tr("امکانات", "Facilities"),
        "health" to tr("سلامت", "Health"),
        "other" to tr("سایر", "Other"),
    )

    private val categoryMap = categories.toMap()
    private val statusMap get() = mapOf(
        "new" to tr("ثبت‌شده", "Recorded"),
        "in_progress" to tr("در حال بررسی", "Under review"),
        "answered" to tr("پاسخ داده شد", "Answered"),
        "closed" to tr("بسته شد", "Closed"),
    )

    fun category(key: String): String = categoryMap[key] ?: key
    fun status(key: String): String = statusMap[key] ?: key
}
