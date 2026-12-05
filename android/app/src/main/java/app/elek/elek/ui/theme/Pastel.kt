package app.elek.elek.ui.theme

import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/**
 * Shape and spacing tokens (iOS `ElekRadius` / `ElekSpacing`).
 *
 * The design is flat: every surface is a rounded rectangle with a hairline border, never a
 * gradient and never a drop shadow. Whitespace carries the hierarchy, so the scale is generous.
 */
object ElekRadius {
    val Card = 20.dp
    val Button = 14.dp
    val Pill = 100.dp
    val Sheet = 24.dp
    val Bar = 24.dp
}

object ElekSpacing {
    val Xs = 4.dp
    val Sm = 8.dp
    val Md = 12.dp
    val Lg = 16.dp
    val Xl = 28.dp
    val Xxl = 40.dp
}

/** Screen background: one flat off-white. Screens keep their scaffolds transparent. */
fun Modifier.elekCanvas(): Modifier = background(ElekColors.Canvas)

/** A flat tint of an accent, for decorative fills that must not add a second hue. */
fun Color.mist(): Color = copy(alpha = 0.28f)

/** The card shape used by every surface in the app. */
val ElekCardShape: RoundedCornerShape get() = RoundedCornerShape(ElekRadius.Card)
