package app.elek.elek.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import app.elek.elek.ui.theme.HelvetiHand

/**
 * The tinted, slightly transparent shadow under raised elements: the fill color with its
 * brightness lowered, never a grey (iOS `RaisedButton.shadowColor`).
 */
fun Color.raisedShadow(): Color {
    val hsv = FloatArray(3)
    android.graphics.Color.colorToHSV(toArgb(), hsv)
    hsv[2] = (hsv[2] - 0.18f).coerceIn(0.08f, 1f)
    return Color(android.graphics.Color.HSVToColor(((alpha * 0.7f) * 255).toInt(), hsv))
}

/** Ink on pastel fills, white only on deep tones (iOS luminance rule). */
fun Color.readableForeground(): Color = if (luminance() > 0.35f) ElekColors.Ink else Color.White

/** A solid, slightly raised button with a hard bottom shadow (iOS `RaisedButton`). */
@Composable
fun RaisedButton(
    title: String,
    backgroundColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true
) {
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val shadowOffset = if (pressed) 0.dp else 2.dp
    val shape = RoundedCornerShape(ElekRadius.Button)
    val shadow = backgroundColor.raisedShadow()
    Box(
        modifier = modifier
            .scale(if (pressed) 0.98f else 1f)
            .padding(bottom = 2.dp)
            .drawBehind {
                drawRoundRect(
                    color = shadow,
                    topLeft = Offset(0f, shadowOffset.toPx()),
                    size = Size(size.width, size.height),
                    cornerRadius = CornerRadius(ElekRadius.Button.toPx())
                )
            }
            .clip(shape)
            .background(if (enabled) backgroundColor else backgroundColor.copy(alpha = 0.5f))
            .clickable(interactionSource = interaction, indication = null, enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = title,
            color = backgroundColor.readableForeground(),
            fontFamily = HelvetiHand,
            fontSize = 17.sp,
            modifier = Modifier.padding(horizontal = 32.dp, vertical = 14.dp)
        )
    }
}

/** Non-interactive look-alike of [RaisedButton] (iOS `RaisedButtonLabel`). */
@Composable
fun RaisedButtonLabel(title: String, backgroundColor: Color, modifier: Modifier = Modifier) {
    Box(modifier = modifier.clip(RoundedCornerShape(ElekRadius.Button)).background(backgroundColor)) {
        Text(
            text = title,
            color = backgroundColor.readableForeground(),
            fontFamily = HelvetiHand,
            fontSize = 17.sp,
            modifier = Modifier.padding(horizontal = 32.dp, vertical = 14.dp)
        )
    }
}

/** Full-width rounded card with a hairline border and a tinted 4dp bottom shadow (iOS `RaisedBox`). */
@Composable
fun RaisedBox(
    boxColor: Color,
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit
) {
    val shadow = boxColor.raisedShadow()
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(bottom = 4.dp)
            .drawBehind {
                drawRoundRect(
                    color = shadow,
                    topLeft = Offset(0f, 4.dp.toPx()),
                    size = Size(size.width, size.height),
                    cornerRadius = CornerRadius(ElekRadius.Card.toPx())
                )
            }
            .clip(RoundedCornerShape(ElekRadius.Card))
            .background(boxColor)
            .border(1.dp, ElekColors.Hairline, RoundedCornerShape(ElekRadius.Card)),
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm),
        content = content
    )
}
