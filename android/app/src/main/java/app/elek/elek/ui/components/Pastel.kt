package app.elek.elek.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekGradients
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import app.elek.elek.ui.theme.mist

/**
 * Title block of a tab or list screen: hand-font title, optional muted subtitle and an
 * optional trailing slot for actions (iOS `ElekScreenHeader`).
 */
@Composable
fun ElekScreenHeader(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    accent: Color = ElekColors.Pink,
    trailing: (@Composable RowScope.() -> Unit)? = null
) {
    Row(
        modifier = modifier.fillMaxWidth().padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(10.dp)
                .clip(CircleShape)
                .background(Brush.linearGradient(listOf(accent, ElekColors.Blue)))
        )
        Column(modifier = Modifier.weight(1f).padding(start = ElekSpacing.Md)) {
            Text(text = title, style = MaterialTheme.typography.headlineMedium, color = ElekColors.Ink)
            if (subtitle != null) {
                Text(text = subtitle, style = MaterialTheme.typography.bodySmall, color = ElekColors.InkSoft)
            }
        }
        trailing?.invoke(this)
    }
}

/** Small rounded label for categories, states and counters (iOS `PastelPill`). */
@Composable
fun PastelPill(
    text: String,
    modifier: Modifier = Modifier,
    tone: Color = ElekColors.Pink,
    leadingIcon: ImageVector? = null
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(ElekRadius.Pill))
            .background(tone.mist())
            .padding(horizontal = ElekSpacing.Md, vertical = ElekSpacing.Xs),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)
    ) {
        if (leadingIcon != null) {
            Icon(
                imageVector = leadingIcon,
                contentDescription = null,
                tint = ElekColors.Ink,
                modifier = Modifier.size(14.dp)
            )
        }
        Text(text = text, style = MaterialTheme.typography.labelSmall, color = ElekColors.Ink)
    }
}

/**
 * Card with the app's hard offset shadow and a hairline border (iOS `PastelCard`).
 * [tone] defaults to the plain surface; pass a mist tone such as `ElekColors.PinkMist`
 * for a tinted card.
 */
@Composable
fun PastelCard(
    modifier: Modifier = Modifier,
    tone: Color = ElekColors.Surface,
    padding: PaddingValues = PaddingValues(ElekSpacing.Lg),
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(ElekRadius.Card)
    Column(
        modifier = modifier
            .padding(bottom = 4.dp)
            .drawBehind {
                drawRoundRect(
                    color = tone.raisedShadow(),
                    topLeft = Offset(0f, 4.dp.toPx()),
                    size = Size(size.width, size.height),
                    cornerRadius = CornerRadius(ElekRadius.Card.toPx())
                )
            }
            .clip(shape)
            .background(tone)
            .border(1.dp, ElekColors.Hairline, shape)
            .padding(padding),
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm),
        content = content
    )
}

/** Circular accent with an icon inside; used for list rows and setting groups. */
@Composable
fun PastelIconBadge(
    icon: ImageVector,
    modifier: Modifier = Modifier,
    tone: Color = ElekColors.Pink
) {
    Box(
        modifier = modifier
            .size(40.dp)
            .clip(CircleShape)
            .background(tone.mist()),
        contentAlignment = Alignment.Center
    ) {
        Icon(imageVector = icon, contentDescription = null, tint = ElekColors.Ink, modifier = Modifier.size(20.dp))
    }
}

/** One-pixel hairline divider on the canvas. */
@Composable
fun PastelDivider(modifier: Modifier = Modifier) {
    Box(modifier = modifier.fillMaxWidth().size(1.dp).background(ElekColors.Hairline))
}

/** The brand gradient, for highlights that need the brush itself (tab indicator, vote button). */
val brandBrush: Brush get() = ElekGradients.Brand
