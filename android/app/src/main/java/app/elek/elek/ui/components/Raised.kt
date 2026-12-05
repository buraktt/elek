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
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/** Ink on pastel fills, white only on deep tones (iOS luminance rule). */
fun Color.readableForeground(): Color = if (luminance() > 0.35f) ElekColors.Ink else Color.White

/**
 * Flat filled button (iOS `RaisedButton`). The name is historical: there is no shadow and no
 * offset any more, only a solid rounded rectangle that dims while pressed.
 */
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
    val fill = when {
        !enabled -> ElekColors.SurfaceMuted
        pressed -> backgroundColor.copy(alpha = 0.86f)
        else -> backgroundColor
    }
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(ElekRadius.Button))
            .background(fill)
            .clickable(
                interactionSource = interaction,
                indication = null,
                enabled = enabled,
                onClick = onClick
            )
            .padding(horizontal = ElekSpacing.Xl, vertical = 13.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.labelLarge,
            color = if (enabled) backgroundColor.readableForeground() else ElekColors.InkFaint,
            textAlign = TextAlign.Center
        )
    }
}

/** A [RaisedButton] look-alike that renders a label without a click target. */
@Composable
fun RaisedButtonLabel(title: String, backgroundColor: Color, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(ElekRadius.Button))
            .background(backgroundColor)
            .padding(horizontal = ElekSpacing.Xl, vertical = 13.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.labelLarge,
            color = backgroundColor.readableForeground()
        )
    }
}

/** Flat full-width card: rounded rectangle, hairline border, no shadow (iOS `RaisedBox`). */
@Composable
fun RaisedBox(
    boxColor: Color,
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(ElekRadius.Card))
            .background(boxColor)
            .border(1.dp, ElekColors.Hairline, RoundedCornerShape(ElekRadius.Card)),
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm),
        content = content
    )
}
