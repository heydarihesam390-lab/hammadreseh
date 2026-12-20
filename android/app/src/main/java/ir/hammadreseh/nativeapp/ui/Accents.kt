package ir.hammadreseh.nativeapp.ui

import androidx.compose.ui.graphics.Color

/**
 * Accent palettes generated from the web `src/styles/tokens.css` `[data-accent]` blocks (same hex values).
 * Indigo is the root palette of the web, so it has no entry here and keeps the default Android scheme.
 */
data class AccentScheme(val primary: Color, val onPrimary: Color, val primaryContainer: Color, val onPrimaryContainer: Color, val inversePrimary: Color)

val ACCENT_DARK: Map<String, AccentScheme> = mapOf(
    "amber" to AccentScheme(primary = Color(0xFFf6bd48), onPrimary = Color(0xFF402d00), primaryContainer = Color(0xFF5c4200), onPrimaryContainer = Color(0xFFffdea6), inversePrimary = Color(0xFF7b5900)),
    "blue" to AccentScheme(primary = Color(0xFF9ecaff), onPrimary = Color(0xFF003258), primaryContainer = Color(0xFF00497d), onPrimaryContainer = Color(0xFFd1e4ff), inversePrimary = Color(0xFF0061a4)),
    "brown" to AccentScheme(primary = Color(0xFFe7bda7), onPrimary = Color(0xFF442a1b), primaryContainer = Color(0xFF5d4030), onPrimaryContainer = Color(0xFFffdbc9), inversePrimary = Color(0xFF775846)),
    "cyan" to AccentScheme(primary = Color(0xFF5ad5e8), onPrimary = Color(0xFF00363d), primaryContainer = Color(0xFF004f58), onPrimaryContainer = Color(0xFFa2eeff), inversePrimary = Color(0xFF006874)),
    "green" to AccentScheme(primary = Color(0xFF93d58c), onPrimary = Color(0xFF003a0b), primaryContainer = Color(0xFF155219), onPrimaryContainer = Color(0xFFaef2a6), inversePrimary = Color(0xFF2e6b2b)),
    "lime" to AccentScheme(primary = Color(0xFFc2cd6c), onPrimary = Color(0xFF2e3400), primaryContainer = Color(0xFF434b00), onPrimaryContainer = Color(0xFFdee987), inversePrimary = Color(0xFF5b6300)),
    "magenta" to AccentScheme(primary = Color(0xFFf8adf6), onPrimary = Color(0xFF560a5c), primaryContainer = Color(0xFF712874), onPrimaryContainer = Color(0xFFffd6f9), inversePrimary = Color(0xFF8c3f8e)),
    "orange" to AccentScheme(primary = Color(0xFFffb68d), onPrimary = Color(0xFF532200), primaryContainer = Color(0xFF763300), onPrimaryContainer = Color(0xFFffdbc9), inversePrimary = Color(0xFF9a4600)),
    "rose" to AccentScheme(primary = Color(0xFFffb1c6), onPrimary = Color(0xFF5e1131), primaryContainer = Color(0xFF7b2947), onPrimaryContainer = Color(0xFFffd9e2), inversePrimary = Color(0xFF984061)),
    "slate" to AccentScheme(primary = Color(0xFFbcc7dc), onPrimary = Color(0xFF263141), primaryContainer = Color(0xFF3c4758), onPrimaryContainer = Color(0xFFd8e3f8), inversePrimary = Color(0xFF545f71)),
    "teal" to AccentScheme(primary = Color(0xFF82d5c8), onPrimary = Color(0xFF003731), primaryContainer = Color(0xFF005048), onPrimaryContainer = Color(0xFF9ef2e4), inversePrimary = Color(0xFF006a60)),
    "violet" to AccentScheme(primary = Color(0xFFd3bbff), onPrimary = Color(0xFF3b1a72), primaryContainer = Color(0xFF533490), onPrimaryContainer = Color(0xFFebdcff), inversePrimary = Color(0xFF6c4fb0)),
)

val ACCENT_LIGHT: Map<String, AccentScheme> = mapOf(
    "amber" to AccentScheme(primary = Color(0xFF7b5900), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFffdea6), onPrimaryContainer = Color(0xFF261900), inversePrimary = Color(0xFFf6bd48)),
    "blue" to AccentScheme(primary = Color(0xFF0061a4), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFd1e4ff), onPrimaryContainer = Color(0xFF001d36), inversePrimary = Color(0xFF9ecaff)),
    "brown" to AccentScheme(primary = Color(0xFF775846), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFffdbc9), onPrimaryContainer = Color(0xFF2c160a), inversePrimary = Color(0xFFe7bda7)),
    "cyan" to AccentScheme(primary = Color(0xFF006874), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFa2eeff), onPrimaryContainer = Color(0xFF001f24), inversePrimary = Color(0xFF5ad5e8)),
    "green" to AccentScheme(primary = Color(0xFF2e6b2b), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFaef2a6), onPrimaryContainer = Color(0xFF002204), inversePrimary = Color(0xFF93d58c)),
    "lime" to AccentScheme(primary = Color(0xFF5b6300), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFdee987), onPrimaryContainer = Color(0xFF1a1e00), inversePrimary = Color(0xFFc2cd6c)),
    "magenta" to AccentScheme(primary = Color(0xFF8c3f8e), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFffd6f9), onPrimaryContainer = Color(0xFF390040), inversePrimary = Color(0xFFf8adf6)),
    "orange" to AccentScheme(primary = Color(0xFF964900), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFffdbc9), onPrimaryContainer = Color(0xFF321200), inversePrimary = Color(0xFFffb68d)),
    "rose" to AccentScheme(primary = Color(0xFF984061), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFffd9e2), onPrimaryContainer = Color(0xFF3e001d), inversePrimary = Color(0xFFffb1c6)),
    "slate" to AccentScheme(primary = Color(0xFF545f71), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFd8e3f8), onPrimaryContainer = Color(0xFF111c2b), inversePrimary = Color(0xFFbcc7dc)),
    "teal" to AccentScheme(primary = Color(0xFF006a60), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFF9ef2e4), onPrimaryContainer = Color(0xFF00201c), inversePrimary = Color(0xFF82d5c8)),
    "violet" to AccentScheme(primary = Color(0xFF6b4fae), onPrimary = Color(0xFFffffff), primaryContainer = Color(0xFFebdcff), onPrimaryContainer = Color(0xFF250059), inversePrimary = Color(0xFFd3bbff)),
)

fun accentScheme(id: String, dark: Boolean): AccentScheme? = (if (dark) ACCENT_DARK else ACCENT_LIGHT)[id]
