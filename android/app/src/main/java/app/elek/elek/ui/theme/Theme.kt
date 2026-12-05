package app.elek.elek.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

/**
 * The shared pastel palette of both clients (iOS `ElekColor` in `Common/DesignSystem.swift`).
 * Flat colour only: no gradients, no shadows. Usage rules live in `.agents/docs/design.md`.
 *
 * The design is light-only, so [ElekTheme] always uses this scheme; the legacy names at the
 * bottom keep pre-redesign call sites compiling by pointing at pastel tones.
 */
object ElekColors {
    // Canvas: one flat off-white with a pink cast. There are no gradients anywhere.
    val Canvas = Color(0xFFFCF7FB)

    // Kept for call sites that still name the old gradient stops.
    val CanvasTop = Canvas
    val CanvasMid = Canvas
    val CanvasBottom = Canvas

    // Surfaces.
    val Surface = Color(0xFFFFFFFF)
    val SurfaceMuted = Color(0xFFFDF7FC)
    val Hairline = Color(0xFFEFEAF6)

    // Text and icons.
    val Ink = Color(0xFF232338)
    val InkSoft = Color(0xFF5F6480)
    val InkFaint = Color(0xFF9BA0B8)

    // Pink: the warm half of the brand.
    val Pink = Color(0xFFFF9EC4)
    val PinkSoft = Color(0xFFFFD3E4)
    val PinkMist = Color(0xFFFFF0F7)
    val PinkDeep = Color(0xFFE05C8C)

    // Blue: the cool half of the brand.
    val Blue = Color(0xFF9CC2FF)
    val BlueSoft = Color(0xFFD6E6FF)
    val BlueMist = Color(0xFFEFF5FF)
    val BlueDeep = Color(0xFF4F7DE6)

    // Small accents.
    val Lilac = Color(0xFFC9B8F5)
    val LilacMist = Color(0xFFF3EDFF)
    val LilacDeep = Color(0xFF7B5FD1)
    val Mint = Color(0xFFA9E5C8)
    val MintMist = Color(0xFFEAFBF2)
    val MintDeep = Color(0xFF2F9A6B)
    val Peach = Color(0xFFFFD1B3)
    val PeachMist = Color(0xFFFFF3EA)
    val PeachDeep = Color(0xFFD97B45)
    val Lemon = Color(0xFFFFE9A6)
    val LemonMist = Color(0xFFFFFBEA)
    val LemonDeep = Color(0xFFB08A22)

    val Error = Color(0xFFE8517A)

    // Legacy aliases: same names the screens used before the pastel redesign.
    val Green = Mint
    val Red = Error
    val Orange = Peach
    val Yellow = Lemon
    val Teal = Color(0xFFA9DDE5)
    val Purple = Lilac
    val Indigo = Color(0xFFAEB8F7)
    val Gray = InkSoft
    val Gray2 = Color(0xFF7F85A0)
    val Gray3 = Color(0xFFC9C5DA)
    val Gray4 = Color(0xFFDED9EC)
    val Gray5 = Hairline
    val Gray6 = SurfaceMuted
}

private val PastelColors = lightColorScheme(
    primary = ElekColors.PinkDeep,
    onPrimary = Color.White,
    primaryContainer = ElekColors.PinkSoft,
    onPrimaryContainer = ElekColors.Ink,
    secondary = ElekColors.BlueDeep,
    onSecondary = Color.White,
    secondaryContainer = ElekColors.BlueSoft,
    onSecondaryContainer = ElekColors.Ink,
    tertiary = ElekColors.LilacDeep,
    onTertiary = Color.White,
    tertiaryContainer = ElekColors.LilacMist,
    onTertiaryContainer = ElekColors.Ink,
    background = ElekColors.Canvas,
    onBackground = ElekColors.Ink,
    surface = ElekColors.Surface,
    onSurface = ElekColors.Ink,
    surfaceVariant = ElekColors.SurfaceMuted,
    onSurfaceVariant = ElekColors.InkSoft,
    outline = Color(0xFFDED6EA),
    outlineVariant = ElekColors.Hairline,
    error = ElekColors.Error,
    onError = Color.White,
    errorContainer = ElekColors.PinkMist,
    onErrorContainer = ElekColors.PinkDeep
)

/**
 * Applies the pastel design. [darkTheme] is accepted for call-site compatibility but ignored:
 * the palette is light-only, see `.agents/docs/design.md`.
 */
@Composable
fun ElekTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    @Suppress("UNUSED_EXPRESSION")
    darkTheme
    MaterialTheme(colorScheme = PastelColors, typography = ElekTypography, content = content)
}
