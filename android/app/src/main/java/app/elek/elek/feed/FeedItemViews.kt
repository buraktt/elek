package app.elek.elek.feed

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChatBubble
import androidx.compose.material.icons.filled.HowToVote
import androidx.compose.material.icons.filled.PersonSearch
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.elek.elek.R
import app.elek.elek.common.parseIsoDate
import app.elek.elek.common.timeAgoDisplay
import app.elek.elek.data.FeedItem
import app.elek.elek.data.FeedUser
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import app.elek.elek.ui.theme.mist

/** One feed row by type; unknown types render a plain label like iOS. */
@Composable
fun FeedItemRow(item: FeedItem, nav: AppNavigator) {
    when (item.type) {
        "vote" -> VoteFeedItem(item, nav)

        "following" -> FollowingFeedItem(item, nav)

        "badge" -> BadgeFeedItem(item)

        "comment" -> CommentFeedItem(item, nav)

        else -> Text(
            text = stringResource(R.string.feed_unknown_type),
            style = MaterialTheme.typography.bodyMedium,
            color = ElekColors.InkSoft,
            modifier = Modifier.padding(ElekSpacing.Lg)
        )
    }
}

@Composable
private fun VoteFeedItem(item: FeedItem, nav: AppNavigator) {
    val questionId = item.question
    FeedItemLayout(item, stringResource(R.string.common_answer), Icons.Filled.HowToVote, ElekColors.Blue) {
        if (item.data != null && questionId != null) {
            LinkColumn(onClick = { nav.toQuestion(questionId) }) {
                Text(
                    text = item.data.question.orEmpty(),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = ElekColors.Ink
                )
                Text(
                    text = item.data.choice.orEmpty(),
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkSoft
                )
            }
        }
    }
}

@Composable
private fun FollowingFeedItem(item: FeedItem, nav: AppNavigator) {
    val questionId = item.question
    val icon = if (questionId != null) Icons.Filled.Search else Icons.Filled.PersonSearch
    FeedItemLayout(item, stringResource(R.string.common_stalk), icon, ElekColors.Pink) {
        if (questionId != null) {
            if (item.data != null) {
                LinkColumn(onClick = { nav.toQuestion(questionId) }) {
                    Text(
                        text = item.data.question.orEmpty(),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = ElekColors.Ink
                    )
                }
            }
        } else {
            item.users.lastOrNull()?.let { user ->
                LinkColumn(onClick = { nav.toProfile(user.id) }) {
                    Text(
                        text = user.name,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = ElekColors.Ink
                    )
                }
            }
        }
    }
}

@Composable
private fun BadgeFeedItem(item: FeedItem) {
    FeedItemLayout(item, stringResource(R.string.feed_earned_badge), Icons.Filled.Verified, ElekColors.Lemon) {
        if (item.meta != null) {
            Text(
                text = item.meta.badge.orEmpty(),
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                color = ElekColors.Ink
            )
        }
    }
}

@Composable
private fun CommentFeedItem(item: FeedItem, nav: AppNavigator) {
    val questionId = item.question
    FeedItemLayout(item, stringResource(R.string.common_comment), Icons.Filled.ChatBubble, ElekColors.Mint) {
        if (item.data != null && questionId != null) {
            LinkColumn(onClick = { nav.toComments("question", questionId, false) }) {
                Text(
                    text = item.data.question.orEmpty(),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = ElekColors.Ink
                )
                Text(
                    text = item.data.comment.orEmpty(),
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkSoft
                )
            }
        }
    }
}

/** User and type tag on top, item specific [body] below them, on a pastel card. */
@Composable
private fun FeedItemLayout(
    item: FeedItem,
    tagText: String,
    tagIcon: ImageVector,
    tagTone: Color,
    body: @Composable ColumnScope.() -> Unit
) {
    PastelCard(modifier = Modifier.fillMaxWidth(), padding = PaddingValues(ElekSpacing.Md)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)
        ) {
            Box(modifier = Modifier.weight(1f)) {
                item.users.firstOrNull()?.let { FeedUserInfo(it, item.createdAt) }
            }
            FeedTypeTag(tagText, tagIcon, tagTone)
        }
        Column(verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)) { body() }
    }
}

@Composable
private fun LinkColumn(onClick: () -> Unit, content: @Composable () -> Unit) {
    Column(modifier = Modifier.clickable(onClick = onClick)) { content() }
}

@Composable
private fun FeedUserInfo(user: FeedUser, createdAt: String) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md)) {
        ProfileImage(imageUrl = user.profileImage, size = 40.dp, useThumbnail = true)
        Column {
            Text(
                text = user.name,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                color = ElekColors.Ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = createdAt.parseIsoDate()?.timeAgoDisplay() ?: createdAt,
                style = MaterialTheme.typography.bodySmall,
                color = ElekColors.InkSoft
            )
        }
    }
}

/** Small pastel pill naming the item type (iOS `FeedTypeTagView`). */
@Composable
fun FeedTypeTag(text: String, icon: ImageVector? = null, tone: Color, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(ElekRadius.Pill))
            .background(tone.mist())
            .padding(horizontal = ElekSpacing.Md, vertical = ElekSpacing.Xs),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)
    ) {
        Icon(
            imageVector = icon ?: Icons.Filled.Star,
            contentDescription = null,
            tint = ElekColors.Ink,
            modifier = Modifier.size(14.dp)
        )
        Text(text = text, style = MaterialTheme.typography.bodySmall, color = ElekColors.Ink)
    }
}
