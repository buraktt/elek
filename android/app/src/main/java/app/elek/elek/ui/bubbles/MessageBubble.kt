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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.elek.elek.ui.theme.ElekColors

private val CurrentUserHighlight = Color(0xFF66CC66)
private val OtherUserHighlight = Color(0xFF6666CC)

/** A colored comment/message bubble with optional name, highlight block, time and tail dot (iOS `MessageBubble`). */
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
    val color = if (isCurrentUser) ElekColors.Green else ElekColors.Blue
    val maxWidth = minOf(280.dp, LocalConfiguration.current.screenWidthDp.dp * 0.7f)
    val shape = RoundedCornerShape(6.dp)
    Box(modifier = modifier.widthIn(max = maxWidth)) {
        Column(
            modifier = Modifier
                .background(color, shape)
                .border(0.5.dp, color.copy(alpha = if (isCurrentUser) 0.2f else 0.15f), shape)
                .padding(8.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            if (username != null) {
                Text(
                    text = username,
                    color = Color.White.copy(alpha = 0.8f),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (highlight != null) HighlightBlock(highlight, isCurrentUser)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Bottom) {
                Text(text = text, color = Color.White, fontSize = 16.sp, modifier = Modifier.weight(1f, fill = false))
                if (time != null) Text(text = time, color = Color.White.copy(alpha = 0.8f), fontSize = 11.sp)
            }
        }
        if (showTail) {
            Box(
                modifier = Modifier
                    .align(if (isCurrentUser) Alignment.BottomEnd else Alignment.BottomStart)
                    .offset(x = if (isCurrentUser) 10.dp else (-10).dp, y = (-26).dp)
                    .size(6.dp)
                    .background(color, CircleShape)
            )
        }
    }
}

@Composable
private fun HighlightBlock(highlight: BubbleHighlight, isCurrentUser: Boolean) {
    when (highlight) {
        is BubbleHighlight.Choice -> Text(
            text = highlight.text,
            color = Color.White,
            fontSize = 12.sp,
            modifier = Modifier
                .background(if (isCurrentUser) CurrentUserHighlight else OtherUserHighlight, RoundedCornerShape(8.dp))
                .padding(4.dp)
        )

        is BubbleHighlight.Reply -> Column(
            modifier = Modifier
                .background(MaterialTheme.colorScheme.background, RoundedCornerShape(6.dp))
                .padding(6.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = highlight.senderName,
                color = ElekColors.Blue,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = highlight.content,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 12.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
