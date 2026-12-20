package ir.hammadreseh.nativeapp

/** Latin digits to Persian digits, like the web `fa()` helper. Other characters are kept as they are. */
fun String.fa(): String = if (isEnglish) this else map { c -> if (c in '0'..'9') '۰' + (c - '0') else c }.joinToString("")

/** Persian and Arabic-Indic digits to ASCII, plus the Persian decimal separator. For parsing typed numbers. */
fun String.enDigits(): String = map { c ->
    when (c) {
        in '۰'..'۹' -> '0' + (c - '۰')
        in '٠'..'٩' -> '0' + (c - '٠')
        '٫', '،' -> if (c == '٫') '.' else ','
        else -> c
    }
}.joinToString("")
