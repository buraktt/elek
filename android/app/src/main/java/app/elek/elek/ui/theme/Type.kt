package app.elek.elek.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import app.elek.elek.R

/** The hand-drawn display font iOS loads as "HelvetiHand". Use it for titles, labels and buttons. */
val HelvetiHand = FontFamily(Font(R.font.helveti_hand))

/** Titles and buttons use [HelvetiHand]; body copy uses the system font (see `.agents/docs/design.md`). */
val ElekTypography = Typography(
    displayLarge = TextStyle(fontFamily = HelvetiHand, fontSize = 44.sp, lineHeight = 50.sp),
    displayMedium = TextStyle(fontFamily = HelvetiHand, fontSize = 38.sp, lineHeight = 44.sp),
    displaySmall = TextStyle(fontFamily = HelvetiHand, fontSize = 32.sp, lineHeight = 38.sp),
    headlineLarge = TextStyle(fontFamily = HelvetiHand, fontSize = 30.sp, lineHeight = 36.sp),
    headlineMedium = TextStyle(fontFamily = HelvetiHand, fontSize = 26.sp, lineHeight = 32.sp),
    headlineSmall = TextStyle(fontFamily = HelvetiHand, fontSize = 22.sp, lineHeight = 28.sp),
    titleLarge = TextStyle(fontFamily = HelvetiHand, fontSize = 20.sp, lineHeight = 26.sp),
    titleMedium = TextStyle(fontFamily = HelvetiHand, fontSize = 17.sp, lineHeight = 22.sp),
    titleSmall = TextStyle(fontFamily = HelvetiHand, fontSize = 15.sp, lineHeight = 20.sp),
    bodyLarge = TextStyle(fontSize = 16.sp, lineHeight = 22.sp),
    bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 20.sp),
    bodySmall = TextStyle(fontSize = 12.sp, lineHeight = 17.sp),
    labelLarge = TextStyle(fontFamily = HelvetiHand, fontSize = 16.sp, lineHeight = 20.sp),
    labelMedium = TextStyle(fontSize = 13.sp, lineHeight = 17.sp, fontWeight = FontWeight.Medium),
    labelSmall = TextStyle(fontFamily = FontFamily.Monospace, fontSize = 11.sp, lineHeight = 15.sp)
)
