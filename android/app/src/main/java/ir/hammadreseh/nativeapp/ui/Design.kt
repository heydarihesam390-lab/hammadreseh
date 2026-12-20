package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.AppPrefs
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Create
import androidx.compose.material.icons.filled.EditNote
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FitnessCenter
import androidx.compose.material.icons.filled.Functions
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Science
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.layout
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.Subjects
import kotlin.math.roundToInt
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/* ---------------- Expressive shapes (same silhouettes as ui.tsx `shapePath`) ---------------- */

enum class ShapeKind(val lobes: Int, val amp: Double) {
    COOKIE9(9, 0.07),
    COOKIE12(12, 0.045),
    SUNNY(8, 0.09),
    CLOVER(4, 0.2),
    BURST(10, 0.12),
}

/** A wavy closed outline inside a square of side [size] pixels, built the same way as the web app. */
fun expressivePath(kind: ShapeKind, size: Float): Path {
    val n = kind.lobes
    val amp = kind.amp
    val r = size / 2.0 / (1 + amp)
    val c = size / 2.0
    val path = Path()
    val steps = 240
    for (i in 0..steps) {
        val t = i.toDouble() / steps * 2 * PI
        val rr = r * (1 + amp * cos(n * t))
        val x = (c + rr * cos(t - PI / 2)).toFloat()
        val y = (c + rr * sin(t - PI / 2)).toFloat()
        if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    path.close()
    path.fillType = PathFillType.NonZero
    return path
}

/** A filled expressive shape with content centred on it. */
@Composable
fun ExpressiveShape(
    kind: ShapeKind,
    size: Dp,
    fill: Color,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit = {},
) {
    Box(modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(Modifier.matchParentSize()) {
            drawPath(expressivePath(kind, this.size.minDimension), fill)
        }
        content()
    }
}

/** The app mark: the web's cookie with the two-book glyph (same SVG paths as components/nav-model.tsx). */
@Composable
fun BrandMark(size: Dp, color: Color, glyph: Color) {
    ExpressiveShape(ShapeKind.COOKIE9, size, color) {
        Canvas(Modifier.size(size * 0.62f)) {
            val s = this.size.minDimension / 100f
            drawCircle(glyph, radius = 12f * s, center = Offset(50f * s, 30f * s))
            val left = PathParser().parsePathString("M47 52 C37 45 24 43 13 46 L13 77 C25 75 37 77 47 85 Z").toPath()
            val right = PathParser().parsePathString("M53 52 C63 45 76 43 87 46 L87 77 C75 75 63 77 53 85 Z").toPath()
            scale(s, s, pivot = Offset.Zero) {
                drawPath(left, glyph)
                drawPath(right, glyph)
            }
        }
    }
}

/* ---------------- Subject tiles and icons ---------------- */

/** Icon for each subject (the web uses Lucide icons; these are the closest Material icons). */
fun subjectIcon(id: String): ImageVector = when (id) {
    "farsi" -> Icons.Filled.Edit
    "math" -> Icons.Filled.Functions
    "quran" -> Icons.Filled.MenuBook
    "defense" -> Icons.Filled.Shield
    "religion" -> Icons.Filled.Favorite
    "science" -> Icons.Filled.Science
    "writing" -> Icons.Filled.Create
    "social" -> Icons.Filled.AccountBalance
    "english" -> Icons.Filled.Language
    "art" -> Icons.Filled.Palette
    "pe" -> Icons.Filled.FitnessCenter
    "tech" -> Icons.Filled.Build
    "arabic" -> Icons.Filled.Translate
    "dictation" -> Icons.Filled.EditNote
    else -> Icons.Filled.Functions
}

/** A small rounded tile with the subject icon, in the subject's container colour. */
@Composable
fun SubjectTile(subjectId: String, size: Dp, dark: Boolean) {
    val p = subjectPalette(Subjects.color(subjectId), dark)
    Box(
        Modifier.size(size).background(p.container, RoundedCornerShape(size * 0.3f)),
        contentAlignment = Alignment.Center,
    ) {
        Icon(subjectIcon(subjectId), contentDescription = null, tint = p.onContainer, modifier = Modifier.size(size * 0.5f))
    }
}

/** Round checkbox for a homework item, in the subject's accent colour. */
@Composable
fun CompleteCheck(checked: Boolean, accent: Color, label: String, onChange: (Boolean) -> Unit) {
    val haptics = LocalHapticFeedback.current
    Box(
        Modifier
            .size(28.dp)
            .clip(CircleShape)
            .border(2.dp, if (checked) accent else MaterialTheme.colorScheme.outline, CircleShape)
            .background(if (checked) accent else Color.Transparent, CircleShape)
            .clickable {
                // Haptics toggle from the profile (web `Prefs.haptics`).
                if (AppPrefs.haptics.value) haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                onChange(!checked)
            }
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) {
        if (checked) Icon(Icons.Filled.Check, contentDescription = null, tint = MaterialTheme.colorScheme.surface, modifier = Modifier.size(18.dp))
    }
}

/* ---------------- Progress ring (attendance) ---------------- */

/**
 * Port of the web `Ring` (components/ui.tsx, Android branch) with the `.ring` CSS from components.css:
 * the SVG is rotated -90° (arc starts at 12 o'clock) and every circle has round caps.
 * The dash offsets are the same as the web, so the visible arc runs from 0 to the value.
 */
@Composable
fun ProgressRing(value: Float, size: Dp, stroke: Dp, color: Color, track: Color, content: @Composable () -> Unit) {
    Box(Modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(Modifier.matchParentSize()) {
            val w = stroke.toPx()
            val r = (this.size.minDimension - w) / 2.0
            val c = 2.0 * PI * r
            val v = value.coerceIn(0f, 1f).toDouble()
            val active = v * c
            val gap = w * 1.2 + w
            val a = maxOf(0.001, active - w)
            val t = maxOf(0.0, c - active - gap * 2 + w)
            val arcSize = androidx.compose.ui.geometry.Size((r * 2).toFloat(), (r * 2).toFloat())
            val topLeft = Offset(w / 2, w / 2)
            // `.ring { transform: rotate(-90deg) }`: angle 0 is 12 o'clock.
            fun deg(len: Double) = (360.0 * len / c).toFloat()
            val top = -90f
            // Track: starts after the active arc plus the gap; dash offset -(active + gap - w/2).
            if (t > 0) {
                drawArc(
                    track,
                    startAngle = top + deg(active + gap - w / 2),
                    sweepAngle = deg(t),
                    useCenter = false,
                    topLeft = topLeft,
                    size = arcSize,
                    style = Stroke(w, cap = StrokeCap.Round),
                )
            }
            // Active arc: dash offset -w/2, length a; drawn on top.
            drawArc(
                color,
                startAngle = top + deg(w / 2.0),
                sweepAngle = deg(a),
                useCenter = false,
                topLeft = topLeft,
                size = arcSize,
                style = Stroke(w, cap = StrokeCap.Round),
            )
        }
        content()
    }
}

/* ---------------- Section heading ---------------- */

@Composable
fun SectionHead(title: String, action: String? = null, onAction: (() -> Unit)? = null) {
    // `.section-head`: min-height 48, margin-top 24, margin-bottom 4; title is title-m 700.
    Row(
        Modifier.fillMaxWidth().defaultMinSize(minHeight = 48.dp).padding(top = 24.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            title,
            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier.weight(1f),
        )
        if (action != null && onAction != null) {
            TextButton(onClick = onAction) { Text(action, style = MaterialTheme.typography.labelLarge) }
        }
    }
}

/** Small pill used for "in progress" and other tags. */
@Composable
fun Pill(text: String, background: Color, foreground: Color) {
    Box(
        Modifier.background(background, RoundedCornerShape(50)).padding(horizontal = 10.dp, vertical = 4.dp),
    ) {
        Text(text, style = MaterialTheme.typography.labelMedium, color = foreground)
    }
}

/** Places the content at (x, y) from the top-start corner without taking up layout space (the web's absolute `.now-shape`). */
fun Modifier.absoluteOffsetNoSize(x: Dp, y: Dp): Modifier = this.then(
    Modifier.layout { measurable, constraints ->
        val p = measurable.measure(constraints.copy(minWidth = 0, minHeight = 0))
        layout(0, 0) { p.place(x.roundToPx(), y.roundToPx()) }
    },
)
