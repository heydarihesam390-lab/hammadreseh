package ir.hammadreseh.nativeapp

/** Labels for the grade types, the same as `src/lib/gradeKinds.ts` in the web app. */
object GradeKinds {
    private val labels get() = mapOf(
        "class_score" to tr("نمره کلاسی", "Class grade"),
        "class_activity" to tr("فعالیت کلاسی", "Class activity"),
        "question" to tr("پرسش", "Question"),
        "exam" to tr("امتحان", "Exam"),
        "monthly_test" to tr("آزمون ماهانه", "Monthly test"),
        "midterm_test" to tr("آزمون میان ترم", "Midterm exam"),
        "term1_test" to tr("آزمون ترم اول", "First-term exam"),
        "term2_test" to tr("آزمون ترم دوم", "Second-term exam"),
    )

    fun label(kind: String?): String? = kind?.let { labels[it] ?: it }
}
