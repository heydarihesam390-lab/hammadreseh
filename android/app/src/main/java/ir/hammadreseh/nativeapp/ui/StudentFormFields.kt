package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import ir.hammadreseh.nativeapp.isEnglish

/** One field of the student form (web `FieldDef` in `components/StudentFields.tsx`). */
data class StudentField(
    val key: String,
    val label: String,
    val kind: String = "text",
    val required: Boolean = false,
    val maxLength: Int? = null,
    val digits: Int? = null,
)

data class StudentSection(val title: String, val fields: List<StudentField>)

/** Grades and class codes as in web `GRADES` and `CLASS_CODES`. */
val STUDENT_GRADES get() = listOf(tr("هفتم", "7th"), tr("هشتم", "8th"), tr("نهم", "9th"))

/** Form for «افزودن دانش‌آموز» (web `ADD_SECTIONS`). */
val ADD_SECTIONS get() = listOf(
    StudentSection(
        tr("دانش‌آموز", "Student"),
        listOf(
            StudentField("full_name", tr("نام و نام خانوادگی", "Full name"), required = true, maxLength = 80),
            StudentField("national_code", tr("کد ملی (کد دانش‌آموزی)", "National ID (student code)"), required = true, digits = 10),
            StudentField("grade", tr("پایه", "Grade"), kind = "grade", required = true),
            StudentField("class_name", tr("کلاس", "Class"), kind = "class", required = true),
            StudentField("birth_date", tr("تاریخ تولد (میلادی)", "Date of birth (Gregorian)"), kind = "date"),
            StudentField("gender", tr("جنسیت", "Gender"), kind = "gender"),
            StudentField("home_address", tr("آدرس منزل", "Home address"), kind = "textarea", maxLength = 500),
            StudentField("home_phone", tr("تلفن ثابت منزل", "Home phone"), kind = "tel", maxLength = 20),
            StudentField("student_phone", tr("تلفن دانش‌آموز", "Student phone"), kind = "tel", required = true, maxLength = 20),
        ),
    ),
    StudentSection(
        tr("پدر", "Father"),
        listOf(
            StudentField("father_name", tr("نام پدر", "Father's name"), maxLength = 80),
            StudentField("father_national_code", tr("کد ملی پدر", "Father's national ID"), digits = 10),
            StudentField("father_job", tr("شغل پدر", "Father's job"), maxLength = 80),
            StudentField("father_mobile", tr("تلفن همراه پدر", "Father's mobile"), kind = "tel", maxLength = 20),
            StudentField("father_work_phone", tr("تلفن محل کار پدر", "Father's work phone"), kind = "tel", maxLength = 20),
        ),
    ),
    StudentSection(
        tr("مادر", "Mother"),
        listOf(
            StudentField("mother_name", tr("نام مادر", "Mother's name"), maxLength = 80),
            StudentField("mother_national_code", tr("کد ملی مادر", "Mother's national ID"), digits = 10),
            StudentField("mother_job", tr("شغل مادر", "Mother's job"), maxLength = 80),
            StudentField("mother_mobile", tr("تلفن همراه مادر", "Mother's mobile"), kind = "tel", maxLength = 20),
            StudentField("mother_work_phone", tr("تلفن محل کار مادر", "Mother's work phone"), kind = "tel", maxLength = 20),
        ),
    ),
    StudentSection(tr("یادداشت", "Note"), listOf(StudentField("staff_note", tr("یادداشت کادر", "Staff note"), kind = "textarea", maxLength = 2000))),
)

/** Shown only in the profile's «اطلاعات بیشتر» (web `HIDDEN_SECTION`). */
val HIDDEN_STUDENT_SECTION get() = StudentSection(
    tr("اطلاعات بیشتر", "More details"),
    listOf(
        StudentField("insurance", tr("بیمه", "Insurance"), maxLength = 200),
        StudentField("chronic_condition", tr("بیماری خاص", "Chronic illness"), kind = "textarea", maxLength = 500),
    ),
)

/** Edit mode of the profile: the add form without the name, plus the hidden section (web `EDIT_SECTIONS`). */
val EDIT_SECTIONS: List<StudentSection> get() = listOf(
    StudentSection(tr("دانش‌آموز", "Student"), ADD_SECTIONS[0].fields.filter { it.key != "full_name" }),
    ADD_SECTIONS[1],
    ADD_SECTIONS[2],
    ADD_SECTIONS[3],
    HIDDEN_STUDENT_SECTION,
)

/** Persian and Arabic digits become ASCII, and surrounding spaces go (web `toAscii`). */
fun toAsciiDigits(s: String): String = buildString {
    for (c in s) {
        append(
            when (c) {
                in '۰'..'۹' -> '0' + (c - '۰')
                in '٠'..'٩' -> '0' + (c - '٠')
                else -> c
            },
        )
    }
}.trim()

/** The first problem as a Persian message, or null (web `validate`). */
fun validateStudent(values: Map<String, String>, sections: List<StudentSection>): String? {
    for (s in sections) for (f in s.fields) {
        val v = toAsciiDigits(values[f.key].orEmpty())
        if (f.required && v.isEmpty()) return tr("«${f.label}» را وارد کنید.", "«${f.label}» is required.")
        if (f.digits != null && v.isNotEmpty() && !Regex("^[0-9]{${f.digits}}$").matches(v)) return tr("«${f.label}» باید ${f.digits} رقم باشد.", "«${f.label}» must have ${f.digits} digits.")
        if (f.kind == "tel" && v.isNotEmpty() && !Regex("^[0-9+\\-() ]{6,20}$").matches(v)) return tr("«${f.label}» معتبر نیست.", "«${f.label}» is not valid.")
        if (f.kind == "date" && v.isNotEmpty() && !Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(v)) return tr("«${f.label}» را به شکل 2011-07-03 وارد کنید.", "«${f.label}» must be entered as 2011-07-03.")
    }
    return null
}

/** Request body values: ASCII digits, empty values left out (web `toPayload`). */
fun payloadOf(values: Map<String, String>): Map<String, String> =
    values.mapValues { toAsciiDigits(it.value) }.filterValues { it.isNotEmpty() }
