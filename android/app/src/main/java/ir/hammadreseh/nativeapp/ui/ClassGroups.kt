package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import ir.hammadreseh.nativeapp.isEnglish

/** Class codes by grade, as web `CLASS_GROUPS` in `src/lib/classes.ts`. */
val CLASS_GROUPS: List<Pair<String, List<String>>> get() = listOf(
    tr("هفتم", "7th") to listOf("A1", "A2"),
    tr("هشتم", "8th") to listOf("B1", "B2"),
    tr("نهم", "9th") to listOf("C1", "C2"),
)

/** Sentinel for students without a class (web `NO_CLASS`). */
const val NO_CLASS = "__none__"

/** "هفتم A1", as web `classLabel`. */
fun classLabel(code: String): String {
    val group = CLASS_GROUPS.firstOrNull { code in it.second } ?: return code
    return "${group.first} $code"
}
