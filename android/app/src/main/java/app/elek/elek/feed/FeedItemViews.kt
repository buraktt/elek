package app.elek.elek.feed

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.elek.elek.R
import app.elek.elek.common.parseIsoDate
import app.elek.elek.common.timeAgoDisplay
import app.elek.elek.data.FeedItem
import app.elek.elek.data.FeedUser
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors

/** One feed row by type; unknown types render a plain label like iOS. */
@Composable
fun FeedItemRow(item: FeedItem, nav: AppNavigator) {
    when (item.type) {
        "vote" -> VoteFeedItem(item, nav)
        "following" -> FollowingFeedItem(item, nav)
        "badge" -> BadgeFeedItem(item)
        "comment" -> CommentFeedItem(item, nav)
        else -> Text(stringResource(R.string.feed_unknown_type), modifier = Modifier.padding(16.dp))
    }
}

@Composable
private fun VoteFeedItem(item: FeedItem, nav: AppNavigator) {
    val questionId = item.question
    FeedItemLayout(item, stringResource(R.string.common_answer), Icons.Filled.HowToVote, ElekColors.Blue.copy(alpha = 0.3f)) {
        if (item.data != null && questionId != null) {
            LinkColumn(onClick = { nav.toQuestion(questionId) }) {
                Text(item.data.question.orEmpty(), fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                Text(item.data.choice.orEmpty(), fontSize = 15.sp)
            }
        }
    }
}

@Composable
private fun FollowingFeedItem(item: FeedItem, nav: AppNavigator) {
    val questionId = item.question
    val icon = if (questionId != null) Icons.Filled.Search else Icons.Filled.PersonSearch
    FeedItemLayout(item, stringResource(R.string.common_stalk), icon, ElekColors.Red.copy(alpha = 0.5f)) {
        if (questionId != null) {
            if (item.data != null) {
                LinkColumn(onClick = { nav.toQuestion(questionId) }) {
                    Text(item.data.question.orEmpty(), fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        } else {
            item.users.lastOrNull()?.let { user ->
                LinkColumn(onClick = { nav.toProfile(user.id) }) {
                    Text(user.name, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun BadgeFeedItem(item: FeedItem) {
    FeedItemLayout(item, stringResource(R.string.feed_earned_badge), Icons.Filled.Verified, ElekColors.Purple.copy(alpha = 0.5f)) {
        if (item.meta != null) {
            Text(item.meta.badge.orEmpty(), fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun CommentFeedItem(item: FeedItem, nav: AppNavigator) {
    val questionId = item.question
    FeedItemLayout(item, stringResource(R.string.common_comment), Icons.Filled.ChatBubble, ElekColors.Gray.copy(alpha = 0.5f)) {
        if (item.data != null && questionId != null) {
            LinkColumn(onClick = { nav.toComments("question", questionId, false) }) {
                Text(item.data.question.orEmpty(), fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                Text(item.data.comment.orEmpty(), fontSize = 15.sp)
            }
        }
    }
}

/** User and type tag on top, item specific [body] indented under the avatar. */
@Composable
private fun FeedItemLayout(
    item: FeedItem,
    tagText: String,
    tagIcon: ImageVector,
    tagColor: Color,
    body: @Composable () -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.Start) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            item.users.firstOrNull()?.let { FeedUserInfo(it, item.createdAt) }
            FeedTypeTag(tagText, tagIcon, tagColor)
        }
        Column(modifier = Modifier.padding(start = 65.dp, end = 16.dp, bottom = 16.dp)) { body() }
    }
}

@Composable
private fun LinkColumn(onClick: () -> Unit, content: @Composable () -> Unit) {
    Column(modifier = Modifier.clickable(onClick = onClick)) { content() }
}

@Composable
private fun FeedUserInfo(user: FeedUser, createdAt: String) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        ProfileImage(imageUrl = user.profileImage, size = 40.dp, useThumbnail = true)
        Column {
            Text(user.name, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
            Text(
                text = createdAt.parseIsoDate()?.timeAgoDisplay() ?: createdAt,
                fontSize = 12.sp,
                color = ElekColors.Gray
            )
        }
    }
}

/** Small colored pill naming the item type (iOS `FeedTypeTagView`). */
@Composable
fun FeedTypeTag(text: String, icon: ImageVector? = null, backgroundColor: Color, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(backgroundColor)
            .padding(horizontal = 8.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Icon(icon ?: Icons.Filled.Star, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
        Text(text, fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface)
    }
}
