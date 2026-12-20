package ir.hammadreseh.nativeapp.ui

import kotlin.math.sin
import kotlin.math.pow
import kotlin.math.PI
import androidx.compose.ui.graphics.Color
import androidx.compose.runtime.Composable
import androidx.compose.animation.core.snap
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Easing
import androidx.compose.animation.core.AnimationSpec
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AppPrefs
import kotlinx.coroutines.delay

/** Motion helpers. Every helper snaps to its end state when the profile's "reduce motion" switch is on. */

/** Enter: fade in and rise 12 dp, staggered by [index] (Material emphasized decelerate). */
fun Modifier.staggeredEnter(index: Int): Modifier = composed {
    val reduce = AppPrefs.reduceMotion.value
    val progress = remember { Animatable(if (reduce) 1f else 0f) }
    LaunchedEffect(Unit) {
        if (!reduce && progress.value < 1f) {
            delay(index * 70L)
            progress.animateTo(1f, tween(480, easing = CubicBezierEasing(0.05f, 0.7f, 0.1f, 1f)))
        }
    }
    val rise = with(LocalDensity.current) { 12.dp.toPx() }
    graphicsLayer {
        alpha = progress.value
        translationY = (1f - progress.value) * rise
    }
}

/** Press feedback: a card eases down to 96% while pressed and springs back on release. */
fun Modifier.pressScale(source: MutableInteractionSource): Modifier = composed {
    val pressed by source.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && !AppPrefs.reduceMotion.value) 0.96f else 1f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessMedium),
        label = "press-scale",
    )
    graphicsLayer {
        scaleX = scale
        scaleY = scale
    }
}

/** Clickable with the press-scale feedback. Keeps the normal ripple indication. */
fun Modifier.pressClickable(enabled: Boolean = true, onClick: () -> Unit): Modifier = composed {
    val source = remember { MutableInteractionSource() }
    this.pressScale(source).clickable(enabled = enabled, interactionSource = source, indication = LocalIndication.current, onClick = onClick)
}

/** Value animations use this spec; with reduce motion on they snap to the end value. */
fun <T> motion(spec: AnimationSpec<T>): AnimationSpec<T> = if (AppPrefs.reduceMotion.value) snap() else spec

/** Elastic ease-out (overshoots a little, then settles): used by the loader morph. */
val ElasticOut = Easing { x ->
    if (x <= 0f) 0f else if (x >= 1f) 1f else
        (2.0.pow(-10.0 * x) * sin((x * 10.0 - 0.75) * 2.0 * PI / 3.0) + 1.0).toFloat()
}

/** Smoothly follows a progress value (0..1). */
@Composable
fun animatedProgress(target: Float): Float =
    animateFloatAsState(target.coerceIn(0f, 1f), motion(spring(dampingRatio = 0.8f, stiffness = 200f)), label = "progress").value

/** Count-up / count-down for a number shown as text. */
@Composable
fun animatedInt(target: Int): Int =
    animateIntAsState(target, motion(tween(durationMillis = 700, easing = FastOutSlowInEasing)), label = "count").value

/** Bar height change (the weekly study bars grow in with a small bounce). */
@Composable
fun animatedFraction(target: Float): Float =
    animateFloatAsState(target, motion(spring(dampingRatio = 0.6f, stiffness = 300f)), label = "bar").value

/** Background colour change, e.g. a homework row turning "done". */
@Composable
fun animatedColor(target: Color): Color =
    animateColorAsState(target, motion(tween(durationMillis = 280)), label = "color").value
