package ir.hammadreseh.nativeapp

/** True when the user chose English in Profile settings. */
val isEnglish: Boolean get() = AppPrefs.language.value == "en"

/** Picks the Persian or English text for the current language. */
fun tr(fa: String, en: String): String = if (isEnglish) en else fa
