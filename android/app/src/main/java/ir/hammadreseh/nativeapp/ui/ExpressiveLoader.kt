package ir.hammadreseh.nativeapp.ui

import androidx.compose.foundation.layout.size
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.pulltorefresh.PullToRefreshState
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.min
import kotlin.math.sin

/**
 * Loading indicator in the spirit of Material 3 Expressive (the Play Store loader):
 * one shape rotates and morphs continuously through a cookie, a clover, a star and a rounded hexagon,
 * then back to the circle. Drawn on a Canvas with no extra dependency.
 *
 * The shape is a radius function of the angle, sampled at [SAMPLES] points. Each step blends two
 * neighbouring samples, so the outline never jumps. The loop is seamless: the last shape is the first one.
 */
@Composable
fun ExpressiveLoader(
    modifier: Modifier = Modifier.size(48.dp),
    color: Color = MaterialTheme.colorScheme.primary,
) {
    val steps = MORPH_SHAPES.size
    val transition = rememberInfiniteTransition(label = "expressive-loader")
    val progress by transition.animateFloat(
        initialValue = 0f,
        targetValue = steps.toFloat(),
        animationSpec = infiniteRepeatable(animation = tween(durationMillis = steps * STEP_MS, easing = LinearEasing)),
        label = "morph",
    )
    // Rotation runs on its own slow, linear clock so it never speeds up with the morph.
    val spin by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(animation = tween(durationMillis = SPIN_MS, easing = LinearEasing)),
        label = "spin",
    )
    val radii = remember { MORPH_SHAPES.map { it.samples() } }

    Canvas(modifier) {
        val base = floor(progress).toInt() % steps
        val next = (base + 1) % steps
        // Ease within each step so the morph flows through the shapes instead of stopping hard.
        val f = progress - floor(progress)
        val k = f * f * (3f - 2f * f) // smooth ease in-out (smoothstep): no overshoot, same speed
        val from = radii[base]
        val to = radii[next]
        val outer = min(size.width, size.height) / 2f * 0.9f
        val path = Path()
        for (i in 0 until SAMPLES) {
            val r = (from[i] + (to[i] - from[i]) * k) * outer
            val x = center(size.width) + UNIT_COS[i] * r
            val y = center(size.height) + UNIT_SIN[i] * r
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        path.close()
        rotate(degrees = spin, pivot = Offset(size.width / 2f, size.height / 2f)) {
            drawPath(path = path, color = color, style = Fill)
        }
    }
}

/**
 * Pull-to-refresh indicator: a small surface disc holding the loader. While the user drags it grows
 * and fades in with the pull fraction; while refreshing it stays at full size.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BoxScope.PullLoader(state: PullToRefreshState, refreshing: Boolean) {
    val fraction = if (refreshing) 1f else state.distanceFraction.coerceIn(0f, 1f)
    if (refreshing || fraction > 0f) {
        Box(
            Modifier
                .align(Alignment.TopCenter)
                .padding(top = 8.dp)
                .size(52.dp)
                .graphicsLayer {
                    val s = 0.6f + 0.4f * fraction
                    scaleX = s
                    scaleY = s
                    alpha = fraction
                }
                .background(MaterialTheme.colorScheme.surfaceContainerHigh, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            ExpressiveLoader(Modifier.size(30.dp))
        }
    }
}

/** Full-page loading state: the indicator centred on the background. */
@Composable
fun FullPageLoader() {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        ExpressiveLoader(Modifier.size(72.dp))
    }
}

private fun center(v: Float) = v / 2f

private const val SAMPLES = 180
private const val STEP_MS = 800
private const val SPIN_MS = 1100

private val UNIT_COS = FloatArray(SAMPLES) { i -> cos(2 * PI * i / SAMPLES).toFloat() }
private val UNIT_SIN = FloatArray(SAMPLES) { i -> sin(2 * PI * i / SAMPLES).toFloat() }

/** A closed radius function r(θ) in [0.55, 1.0] of the outer radius. */
private class MorphShape(val radius: (Double) -> Double) {
    fun samples(): FloatArray = FloatArray(SAMPLES) { i ->
        radius(2 * PI * i / SAMPLES).toFloat().coerceIn(0.55f, 1f)
    }
}

/** Circle → rounded hexagon → clover → star → cookie → circle (so the loop closes on the circle). */
private val MORPH_SHAPES = listOf(
    MorphShape { 1.0 },
    MorphShape { θ ->
        // Rounded hexagon: a polygon with its corners cut by the clamp in the sampler.
        val sector = PI / 3
        val a = (θ % sector) - sector / 2
        min(1.0, 0.9 / cos(a))
    },
    MorphShape { θ -> 0.8 + 0.2 * cos(4 * θ) },
    MorphShape { θ -> 0.62 + 0.38 * abs(cos(5 * θ / 2)).let { it * it * it } },
    MorphShape { θ -> 0.9 + 0.1 * cos(9 * θ) },
)
