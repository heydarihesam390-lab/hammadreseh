package ir.hammadreseh.nativeapp.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import ir.hammadreseh.nativeapp.AppPrefs
import ir.hammadreseh.nativeapp.R

/*
 * The web app's design tokens (src/styles/tokens.css), copied as values so the native app
 * looks the same. Colours follow the system light/dark setting, like the web's dark/light themes.
 */

/** Extra semantic colours that Material 3 does not have. */
data class HamColors(
    val isDark: Boolean,
    val warning: Color,
    val onWarning: Color,
    val warningContainer: Color,
    val onWarningContainer: Color,
    val success: Color,
    val successContainer: Color,
    val onSuccessContainer: Color,
)

val LocalHamColors = staticCompositionLocalOf<HamColors> { error("HamColors not provided") }

/** One subject's colours: container, text on it, and an accent for small details. */
data class SubjectPalette(val container: Color, val onContainer: Color, val accent: Color)

private val darkSubjects = mapOf(
    "blue" to SubjectPalette(Color(0xFF2b4a86), Color(0xFFd8e2ff), Color(0xFFadc6ff)),
    "violet" to SubjectPalette(Color(0xFF4f3f8a), Color(0xFFe8ddff), Color(0xFFcfbcff)),
    "teal" to SubjectPalette(Color(0xFF0b4f4a), Color(0xFFa6f1e8), Color(0xFF78d8cc)),
    "green" to SubjectPalette(Color(0xFF2c4f1e), Color(0xFFc8efb0), Color(0xFFa5d58e)),
    "rose" to SubjectPalette(Color(0xFF6e2c47), Color(0xFFffd9e3), Color(0xFFffb0c8)),
    "amber" to SubjectPalette(Color(0xFF5a4300), Color(0xFFffdf9c), Color(0xFFf0c048)),
    "orange" to SubjectPalette(Color(0xFF6b3511), Color(0xFFffdbc8), Color(0xFFffb68c)),
    "sand" to SubjectPalette(Color(0xFF4b4532), Color(0xFFece2c4), Color(0xFFd4c79f)),
    "cyan" to SubjectPalette(Color(0xFF004f5e), Color(0xFFb2ecff), Color(0xFF7fd2ea)),
    "slate" to SubjectPalette(Color(0xFF3b4655), Color(0xFFd7e3f6), Color(0xFFb6c7dd)),
)

private val lightSubjects = mapOf(
    "blue" to SubjectPalette(Color(0xFFd8e2ff), Color(0xFF001a41), Color(0xFF3a5ba9)),
    "violet" to SubjectPalette(Color(0xFFe8ddff), Color(0xFF22005d), Color(0xFF6750a4)),
    "teal" to SubjectPalette(Color(0xFFb9f0e8), Color(0xFF00201d), Color(0xFF006a63)),
    "green" to SubjectPalette(Color(0xFFc8efb0), Color(0xFF072100), Color(0xFF3d6a2a)),
    "rose" to SubjectPalette(Color(0xFFffd9e3), Color(0xFF3e0021), Color(0xFF9a3f64)),
    "amber" to SubjectPalette(Color(0xFFffdf9c), Color(0xFF251a00), Color(0xFF795900)),
    "orange" to SubjectPalette(Color(0xFFffdbc8), Color(0xFF331200), Color(0xFF8f4c1f)),
    "sand" to SubjectPalette(Color(0xFFf1e6c6), Color(0xFF211b07), Color(0xFF685e3e)),
    "cyan" to SubjectPalette(Color(0xFFb2ecff), Color(0xFF001f27), Color(0xFF006879)),
    "slate" to SubjectPalette(Color(0xFFd7e3f6), Color(0xFF111c2b), Color(0xFF4e5e74)),
)

/** Palette for a subject colour name ("blue", "rose", …). Unknown names fall back to slate. */
fun subjectPalette(name: String, dark: Boolean): SubjectPalette {
    val map = if (dark) darkSubjects else lightSubjects
    return map[name] ?: map.getValue("slate")
}

private val DarkScheme = darkColorScheme(
    primary = Color(0xFFb8c3ff), onPrimary = Color(0xFF1b2a6b),
    primaryContainer = Color(0xFF34428c), onPrimaryContainer = Color(0xFFdde1ff),
    inversePrimary = Color(0xFF4c5bb0),
    secondary = Color(0xFFc3c5dd), onSecondary = Color(0xFF2c2f42),
    secondaryContainer = Color(0xFF3f4359), onSecondaryContainer = Color(0xFFdfe1f9),
    tertiary = Color(0xFF7ed8c4), onTertiary = Color(0xFF00382e),
    tertiaryContainer = Color(0xFF005144), onTertiaryContainer = Color(0xFF9df4df),
    error = Color(0xFFffb4ab), onError = Color(0xFF690005),
    errorContainer = Color(0xFF8c1d18), onErrorContainer = Color(0xFFffdad6),
    background = Color(0xFF0f1220), onBackground = Color(0xFFe4e1ec),
    surface = Color(0xFF0f1220), onSurface = Color(0xFFe4e1ec),
    surfaceDim = Color(0xFF0f1220), surfaceBright = Color(0xFF353849),
    surfaceContainerLowest = Color(0xFF0a0d1a), surfaceContainerLow = Color(0xFF171a29),
    surfaceContainer = Color(0xFF1c1f2e), surfaceContainerHigh = Color(0xFF262939),
    surfaceContainerHighest = Color(0xFF313444),
    surfaceVariant = Color(0xFF313444), onSurfaceVariant = Color(0xFFc6c5d3),
    outline = Color(0xFF8f909e), outlineVariant = Color(0xFF454652),
    inverseSurface = Color(0xFFe4e1ec), inverseOnSurface = Color(0xFF2f3040),
)

private val LightScheme = lightColorScheme(
    primary = Color(0xFF4a59a9), onPrimary = Color(0xFFffffff),
    primaryContainer = Color(0xFFdde1ff), onPrimaryContainer = Color(0xFF00105c),
    inversePrimary = Color(0xFFb8c3ff),
    secondary = Color(0xFF5a5d72), onSecondary = Color(0xFFffffff),
    secondaryContainer = Color(0xFFdfe1f9), onSecondaryContainer = Color(0xFF171b2c),
    tertiary = Color(0xFF006b5b), onTertiary = Color(0xFFffffff),
    tertiaryContainer = Color(0xFFa0f2de), onTertiaryContainer = Color(0xFF00201a),
    error = Color(0xFFba1a1a), onError = Color(0xFFffffff),
    errorContainer = Color(0xFFffdad6), onErrorContainer = Color(0xFF410002),
    background = Color(0xFFfbf8ff), onBackground = Color(0xFF1b1b21),
    surface = Color(0xFFfbf8ff), onSurface = Color(0xFF1b1b21),
    surfaceDim = Color(0xFFdbd9e0), surfaceBright = Color(0xFFfbf8ff),
    surfaceContainerLowest = Color(0xFFffffff), surfaceContainerLow = Color(0xFFf5f2fa),
    surfaceContainer = Color(0xFFefedf5), surfaceContainerHigh = Color(0xFFe9e7ef),
    surfaceContainerHighest = Color(0xFFe3e1e9),
    surfaceVariant = Color(0xFFe3e1e9), onSurfaceVariant = Color(0xFF46464f),
    outline = Color(0xFF767680), outlineVariant = Color(0xFFc6c5d0),
    inverseSurface = Color(0xFF303036), inverseOnSurface = Color(0xFFf2eff7),
)

private val VazirFamily = FontFamily(
    Font(R.font.vazirmatn_regular, FontWeight.Normal),
    Font(R.font.vazirmatn_medium, FontWeight.Medium),
    Font(R.font.vazirmatn_semibold, FontWeight.SemiBold),
    Font(R.font.vazirmatn_bold, FontWeight.Bold),
    Font(R.font.vazirmatn_extrabold, FontWeight.ExtraBold),
)

/** Type scale from tokens.css (rem values converted at 16 px). Text is right-aligned by default. */
private fun role(size: Int, line: Int, weight: FontWeight) = TextStyle(
    fontFamily = VazirFamily,
    fontSize = size.sp,
    lineHeight = line.sp,
    fontWeight = weight,
    textAlign = TextAlign.Start,
)

private val HamTypography = Typography(
    displayLarge = role(48, 60, FontWeight.SemiBold),
    displayMedium = role(34, 40, FontWeight.Bold),
    displaySmall = role(34, 40, FontWeight.Bold),
    headlineLarge = role(30, 40, FontWeight.Bold),
    headlineMedium = role(26, 36, FontWeight.Bold),
    headlineSmall = role(22, 32, FontWeight.SemiBold),
    titleLarge = role(20, 30, FontWeight.SemiBold),
    titleMedium = role(16, 26, FontWeight.SemiBold),
    titleSmall = role(14, 24, FontWeight.SemiBold),
    bodyLarge = role(16, 30, FontWeight.Normal),
    bodyMedium = role(14, 25, FontWeight.Normal),
    bodySmall = role(12, 20, FontWeight.Normal),
    labelLarge = role(14, 21, FontWeight.SemiBold),
    labelMedium = role(12, 18, FontWeight.SemiBold),
    labelSmall = role(11, 15, FontWeight.SemiBold),
)

private val HamShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun HamTheme(content: @Composable () -> Unit) {
    // Theme and accent follow the profile settings (web `Prefs.theme` and `Prefs.accent`).
    val dark = when (AppPrefs.theme.value) {
        "dark" -> true
        "light" -> false
        else -> isSystemInDarkTheme()
    }
    val base = if (dark) DarkScheme else LightScheme
    val accent = accentScheme(AppPrefs.accent.value, dark)
    val colors = if (accent == null) base else base.copy(
        primary = accent.primary,
        onPrimary = accent.onPrimary,
        primaryContainer = accent.primaryContainer,
        onPrimaryContainer = accent.onPrimaryContainer,
        inversePrimary = accent.inversePrimary,
    )
    val extras = if (dark) {
        HamColors(
            isDark = true,
            warning = Color(0xFFf3c06a), onWarning = Color(0xFF412d00),
            warningContainer = Color(0xFF5c4300), onWarningContainer = Color(0xFFffdfa6),
            success = Color(0xFF8fd6a4), successContainer = Color(0xFF1d5132), onSuccessContainer = Color(0xFFabf2bf),
        )
    } else {
        HamColors(
            isDark = false,
            warning = Color(0xFF7a5900), onWarning = Color(0xFFffffff),
            warningContainer = Color(0xFFffdfa6), onWarningContainer = Color(0xFF261a00),
            success = Color(0xFF2b6a42), successContainer = Color(0xFFc4f0cf), onSuccessContainer = Color(0xFF00210d),
        )
    }
    // Text size follows the profile setting: small 0.9, normal 1, large 1.1 (web `--text-scale`).
    val scale = when (AppPrefs.textScale.value) {
        "small" -> 0.9f
        "large" -> 1.1f
        else -> 1f
    }
    val density = LocalDensity.current
    CompositionLocalProvider(
        LocalDensity provides Density(density.density, density.fontScale * scale),
        LocalHamColors provides extras,
    ) {
        MaterialTheme(colorScheme = colors, typography = HamTypography, shapes = HamShapes, content = content)
    }
}
