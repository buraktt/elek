package app.elek.elek.ui.bubbles

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/**
 * A pastel comment/message bubble with optional name, highlight block, time and tail dot
 * (iOS `MessageBubble`). The current user writes on pink, everyone else on soft blue.
 */
@Composable
fun MessageBubble(
    text: String,
    isCurrentUser: Boolean,
    modifier: Modifier = Modifier,
    username: String? = null,
    highlight: BubbleHighlight? = null,
    time: String? = null,
    showTail: Boolean = true
) {
    val fill = if (isCurrentUser) ElekColors.Pink else ElekColors.BlueSoft
    val tailColor = if (isCurrentUser) ElekColors.Pink else ElekColors.Blue
    val maxWidth = minOf(280.dp, LocalConfiguration.current.screenWidthDp.dp * 0.7f)
    val shape = RoundedCornerShape(ElekRadius.Card)
    Box(modifier = modifier.widthIn(max = maxWidth)) {
        Column(
            modifier = Modifier
                .background(fill, shape)
                .border(1.dp, ElekColors.Hairline, shape)
                .padding(ElekSpacing.Md),
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)
        ) {
            if (username != null) {
                Text(
                    text = username.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = ElekColors.InkFaint,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (highlight != null) HighlightBlock(highlight, isCurrentUser)
            Row(horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm), verticalAlignment = Alignment.Bottom) {
                Text(
                    text = text,
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.Ink,
                    modifier = Modifier.weight(1f, fill = false)
                )
                if (time != null) {
                    Text(
                        text = time,
                        style = MaterialTheme.typography.bodySmall,
                        color = ElekColors.InkFaint
                    )
                }
            }
        }
        if (showTail) {
            Box(
                modifier = Modifier
                    .align(if (isCurrentUser) Alignment.BottomEnd else Alignment.BottomStart)
                    .offset(x = if (isCurrentUser) 10.dp else (-10).dp, y = (-26).dp)
                    .size(6.dp)
                    .background(tailColor, CircleShape)
            )
        }
    }
}

@Composable
private fun HighlightBlock(highlight: BubbleHighlight, isCurrentUser: Boolean) {
    when (highlight) {
        is BubbleHighlight.Choice -> Text(
            text = highlight.text,
            style = MaterialTheme.typography.bodySmall,
            color = ElekColors.Ink,
            modifier = Modifier
                .background(
                    if (isCurrentUser) ElekColors.MintMist else ElekColors.PeachMist,
                    RoundedCornerShape(ElekRadius.Button)
                )
                .padding(ElekSpacing.Xs)
        )

        is BubbleHighlight.Reply -> Column(
            modifier = Modifier
                .background(ElekColors.Surface, RoundedCornerShape(ElekRadius.Button))
                .padding(ElekSpacing.Xs),
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)
        ) {
            Text(
                text = highlight.senderName,
                style = MaterialTheme.typography.labelSmall,
                color = ElekColors.PinkDeep
            )
            Text(
                text = highlight.content,
                style = MaterialTheme.typography.bodySmall,
                color = ElekColors.InkSoft,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
