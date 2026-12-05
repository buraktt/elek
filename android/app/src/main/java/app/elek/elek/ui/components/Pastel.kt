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
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/**
 * Typography-first screen header (iOS `ElekScreenHeader`).
 *
 * The oversized title is the loudest element on the screen; the thin colour [accent] rule under
 * it is the only ornament in the design. Pushed screens keep their top bar for the back arrow and
 * pass an empty title, so the title appears exactly once, in the content.
 */
@Composable
fun ElekScreenHeader(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    accent: Color = ElekColors.Pink,
    overline: String? = null,
    trailing: (@Composable RowScope.() -> Unit)? = null
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(start = ElekSpacing.Lg, end = ElekSpacing.Lg, top = ElekSpacing.Sm, bottom = ElekSpacing.Md),
        verticalAlignment = Alignment.Top
    ) {
        Column(modifier = Modifier.weight(1f)) {
            if (overline != null) {
                Text(
                    text = overline.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = accent
                )
                Spacer(Modifier.height(ElekSpacing.Xs + 2.dp))
            }
            Text(
                text = title,
                style = MaterialTheme.typography.displaySmall,
                color = ElekColors.Ink,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(ElekSpacing.Md))
            Box(
                modifier = Modifier
                    .width(28.dp)
                    .height(3.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(accent)
            )
            if (subtitle != null) {
                Spacer(Modifier.height(ElekSpacing.Md))
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkSoft
                )
            }
        }
        trailing?.invoke(this)
    }
}

/** Small uppercase label that opens a list or group of cards (iOS `SectionLabel`). */
@Composable
fun SectionLabel(text: String, modifier: Modifier = Modifier, color: Color = ElekColors.InkFaint) {
    Text(
        text = text.uppercase(),
        style = MaterialTheme.typography.labelSmall,
        color = color,
        modifier = modifier.padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Sm)
    )
}

/**
 * Flat rounded rectangle. No shadow: a hairline border and the tinted [tone] separate it from the
 * canvas. Pass `padding = PaddingValues(0.dp)` for cards that hold full-bleed rows and dividers.
 */
@Composable
fun PastelCard(
    modifier: Modifier = Modifier,
    tone: Color = ElekColors.Surface,
    padding: PaddingValues = PaddingValues(ElekSpacing.Lg),
    content: @Composable ColumnScope.() -> Unit
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(ElekRadius.Card))
            .background(tone)
            .border(1.dp, ElekColors.Hairline, RoundedCornerShape(ElekRadius.Card))
            .padding(padding),
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm),
        content = content
    )
}

/** Rounded square accent with an icon inside; used for list rows and setting groups. */
@Composable
fun PastelIconBadge(
    icon: ImageVector,
    modifier: Modifier = Modifier,
    tone: Color = ElekColors.PinkSoft
) {
    Box(
        modifier = modifier
            .size(40.dp)
            .clip(RoundedCornerShape(13.dp))
            .background(tone),
        contentAlignment = Alignment.Center
    ) {
        Icon(imageVector = icon, contentDescription = null, tint = ElekColors.Ink, modifier = Modifier.size(19.dp))
    }
}

/** Flat capsule label (iOS `PastelPill`). */
@Composable
fun PastelPill(
    text: String,
    modifier: Modifier = Modifier,
    tone: Color = ElekColors.PinkSoft,
    leadingIcon: ImageVector? = null
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(ElekRadius.Pill))
            .background(tone)
            .padding(horizontal = ElekSpacing.Md, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Xs + 2.dp)
    ) {
        if (leadingIcon != null) {
            Icon(imageVector = leadingIcon, contentDescription = null, tint = ElekColors.Ink, modifier = Modifier.size(13.dp))
        }
        Text(text = text, style = MaterialTheme.typography.labelMedium, color = ElekColors.Ink)
    }
}

/** One-pixel hairline divider. */
@Composable
fun PastelDivider(modifier: Modifier = Modifier) {
    Box(modifier = modifier.fillMaxWidth().height(1.dp).background(ElekColors.Hairline))
}
