package ir.hammadreseh.nativeapp

/**
 * A subject of grade 9, the same data as `src/data/subjects.ts` in the web app.
 * [teacher] is the bare name (the "دبیر" prefix is added by [Subjects.teacher]).
 * [short] is the label used on tiles; [color] names the palette colour (see ui/Theme.kt).
 */
data class Subject(
    val name: String,
    val teacher: String,
    val short: String = name,
    val color: String = "slate",
)

object Subjects {
    private val items: Map<String, Subject> get() = mapOf(
        "farsi" to Subject(tr("ادبیات فارسی", "Persian Literature"), tr("تمدنی", "Civilization"), tr("ادبیات", "Literature"), "rose"),
        "math" to Subject(tr("ریاضیات", "Mathematics"), tr("آقاسی‌پور", "Aghasipour"), tr("ریاضی", "Math"), "blue"),
        "quran" to Subject(tr("قرآن", "Quran"), tr("اباذری", "Abazari"), tr("قرآن", "Quran"), "teal"),
        "defense" to Subject(tr("آمادگی دفاعی", "Defense Readiness"), tr("نانواکناری", "Nanvakenari"), tr("دفاعی", "Defense"), "slate"),
        "religion" to Subject(tr("از من تا خدا", "From Me to God"), tr("اباذری", "Abazari"), tr("از من تا خدا", "From Me to God"), "sand"),
        "science" to Subject(tr("علوم تجربی", "Experimental Sciences"), tr("مریجی", "Merjei"), tr("علوم", "Science"), "green"),
        "writing" to Subject(tr("نگارش", "Writing"), tr("اسدی", "Asadi"), tr("نگارش", "Writing"), "violet"),
        "social" to Subject(tr("مطالعات اجتماعی", "Social Studies"), tr("حسینی", "Hosseini"), tr("مطالعات", "Studies"), "amber"),
        "english" to Subject(tr("زبان انگلیسی", "English Language"), tr("پورمرادی", "Pourmoradi"), tr("زبان", "Language"), "orange"),
        "art" to Subject(tr("هنر", "Art"), tr("حسینی", "Hosseini"), tr("هنر", "Art"), "cyan"),
        "pe" to Subject(tr("ورزش", "Sports"), tr("ادبی", "Literary"), tr("ورزش", "Sports"), "green"),
        "tech" to Subject(tr("کار و فناوری", "Work and Technology"), tr("سروش", "Soroush"), tr("کار و فناوری", "Work and Technology"), "slate"),
        "arabic" to Subject(tr("زبان عربی", "Arabic Language"), tr("رضاپور", "Rezapour"), tr("عربی", "Arabic"), "teal"),
        "dictation" to Subject(tr("املا فارسی", "Persian Dictation"), tr("تمدنی", "Civilization"), tr("املا", "Dictation"), "sand"),
    )

    private fun of(id: String): Subject? = items[id]

    /** Full name of a subject; unknown ids show the id itself. */
    fun name(id: String): String = of(id)?.name ?: id

    /** Short label for tiles. */
    fun short(id: String): String = of(id)?.short ?: id

    /** Palette colour name ("blue", "rose", …). Unknown subjects use "slate". */
    fun color(id: String): String = of(id)?.color ?: "slate"

    /** Subjects a student can report study hours for (PE is excluded, as on the web). */
    /** Every subject id with its Persian name, in web order. */
    fun all(): List<Pair<String, String>> = items.map { (id, s) -> id to s.name }

    fun reportable(): List<Pair<String, String>> =
        items.filterKeys { it != "pe" }.map { (id, s) -> id to s.name }

    /** Teacher label as the school writes it, e.g. "دبیر تمدنی". */
    fun teacher(id: String): String = of(id)?.teacher?.let { tr("دبیر $it", "Teacher $it") } ?: ""
}
