package app.elek.elek.ui.theme

import androidx.compose.foundation.background
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/** The only gradients in the app (iOS `ElekGradient`). See `.agents/docs/design.md`. */
object ElekGradients {
    val Brand = Brush.linearGradient(listOf(ElekColors.Pink, ElekColors.Lilac, ElekColors.Blue))
    val Warm = Brush.linearGradient(listOf(Color(0xFFFFB3CE), Color(0xFFFFD9C2)))
    val Cool = Brush.linearGradient(listOf(ElekColors.Blue, Color(0xFFB7A6F5)))
    val Canvas = Brush.verticalGradient(listOf(ElekColors.CanvasTop, ElekColors.CanvasMid, ElekColors.CanvasBottom))
}

object ElekRadius {
    val Card = 20.dp
    val Button = 18.dp
    val Pill = 100.dp
    val Sheet = 28.dp
    val Bar = 24.dp
}

object ElekSpacing {
    val Xs = 4.dp
    val Sm = 8.dp
    val Md = 12.dp
    val Lg = 16.dp
    val Xl = 24.dp
    val Xxl = 32.dp
}

/** Screen background: the vertical pastel canvas. Screens keep their scaffolds transparent. */
fun Modifier.elekCanvas(): Modifier = background(ElekGradients.Canvas)

/** Soft tinted fill for a pastel accent: [ElekColors.PinkMist] for pink, and so on. */
fun Color.mist(): Color = copy(alpha = 0.28f)
