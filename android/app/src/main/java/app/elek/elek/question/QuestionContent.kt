package app.elek.elek.question

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChatBubble
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.elek.elek.R
import app.elek.elek.data.Choice
import app.elek.elek.data.Question
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import java.util.Locale

@Composable
private fun secondaryTextColor(): Color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f)

@Composable
internal fun QuestionContent(
    question: Question,
    nav: AppNavigator,
    onLike: () -> Unit,
    onDislike: () -> Unit,
    onToggleFollow: () -> Unit
) {
    val creatorId = question.createdBy
    val creatorName = question.createdByName
    if (creatorId != null && creatorName != null) {
        CreatorRow(creatorName, question.createdByProfileImage, onClick = { nav.toProfile(creatorId) })
    }
    Text(
        text = question.text,
        fontSize = 24.sp,
        fontWeight = FontWeight.Bold,
        lineHeight = 32.sp,
        textAlign = TextAlign.Center,
        modifier = Modifier.fillMaxWidth().padding(top = 8.dp, start = 4.dp, end = 4.dp)
    )
    Column(verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.padding(top = 8.dp)) {
        question.choices.sortedByDescending { it.votes ?: 0 }.forEach { choice ->
            val onClick = if ((choice.votes ?: 0) > 0) {
                { nav.toVoters(choice.id, question.text, choice.text) }
            } else {
                null
            }
            ChoiceCard(choice, question, onClick)
        }
    }
    ReactionRow(question, onLike, onDislike, onToggleFollow)
    StatsRow(question)
    CommentsButton(onClick = { nav.toComments("question", question.id, true) })
}

@Composable
private fun CreatorRow(name: String, imageUrl: String?, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        ProfileImage(imageUrl = imageUrl, size = 40.dp)
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                text = stringResource(R.string.questions_asked_by),
                fontSize = 11.sp,
                fontWeight = FontWeight.Medium,
                color = secondaryTextColor()
            )
            Text(
                text = name,
                fontSize = 15.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Icon(Icons.Filled.ChevronRight, contentDescription = null, tint = secondaryTextColor())
    }
}

@Composable
private fun ChoiceCard(choice: Choice, question: Question, onClick: (() -> Unit)?) {
    val votes = choice.votes ?: 0
    val maxVotes = question.choices.maxOfOrNull { it.votes ?: 0 } ?: 0
    val percentage = votes.toFloat() / maxOf(question.votes ?: 0, 1) * 100
    val isWinning = votes == maxVotes && maxVotes > 0
    val isUserChoice = question.choice == choice.id
    val highlight = when {
        isWinning -> ElekColors.Green
        isUserChoice -> ElekColors.Pink
        else -> null
    }
    val shape = RoundedCornerShape(16.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(2.dp, shape)
            .clip(shape)
            .background(highlight?.copy(alpha = 0.12f) ?: MaterialTheme.colorScheme.surfaceVariant)
            .border(2.dp, highlight?.copy(alpha = 0.4f) ?: Color.Transparent, shape)
            .let { if (onClick != null) it.clickable(onClick = onClick) else it }
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = choice.text,
                fontSize = 16.sp,
                fontWeight = if (isWinning) FontWeight.SemiBold else FontWeight.Normal,
                modifier = Modifier.weight(1f).padding(vertical = 2.dp)
            )
            if (votes > 0) {
                Column(horizontalAlignment = Alignment.End, modifier = Modifier.widthIn(min = 65.dp)) {
                    Text(
                        text = String.format(Locale.US, "%.1f%%", percentage),
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (isWinning) ElekColors.Green else MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = stringResource(R.string.questions_votes, votes),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                        color = secondaryTextColor(),
                        modifier = Modifier.padding(top = 4.dp)
                    )
                }
            }
        }
        if (votes > 0) {
            val fraction by animateFloatAsState(percentage / 100f, tween(500), label = "choiceProgress")
            Box(
                modifier = Modifier
                    .padding(start = 16.dp, end = 16.dp, bottom = 12.dp)
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(ElekColors.Gray.copy(alpha = 0.15f))
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(fraction.coerceIn(0f, 1f))
                        .height(6.dp)
                        .background(if (isWinning) ElekColors.Green else ElekColors.Blue)
                )
            }
        }
    }
}

@Composable
private fun ReactionRow(question: Question, onLike: () -> Unit, onDislike: () -> Unit, onToggleFollow: () -> Unit) {
    val following = question.isFollowing ?: false
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally)
    ) {
        PillButton(
            label = stringResource(R.string.questions_mis),
            icon = R.drawable.img_fire,
            color = if (question.reaction == "like") ElekColors.Orange else ElekColors.Gray4,
            count = question.likes ?: 0,
            onClick = onLike
        )
        PillButton(
            label = stringResource(R.string.questions_pis),
            icon = R.drawable.img_poop,
            color = if (question.reaction == "dislike") ElekColors.Blue else ElekColors.Gray4,
            count = question.dislikes ?: 0,
            onClick = onDislike
        )
        PillButton(
            label = stringResource(if (following) R.string.common_unfollow else R.string.questions_follow),
            icon = R.drawable.img_footsteps,
            color = if (following) ElekColors.Red else ElekColors.Blue,
            count = 0,
            onClick = onToggleFollow
        )
    }
}

@Composable
private fun PillButton(label: String, icon: Int, color: Color, count: Int, onClick: () -> Unit) {
    val shape = RoundedCornerShape(20.dp)
    Row(
        modifier = Modifier
            .shadow(2.dp, shape)
            .clip(shape)
            .background(color)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Image(
            painter = painterResource(icon),
            contentDescription = null,
            colorFilter = ColorFilter.tint(Color.White),
            modifier = Modifier.size(18.dp)
        )
        Text(text = label, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
        if (count > 0) {
            Text(
                text = count.toString(),
                color = Color.White,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.3f))
                    .padding(horizontal = 6.dp, vertical = 2.dp)
            )
        }
    }
}

@Composable
private fun StatsRow(question: Question) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        StatCard(question.votes ?: 0, stringResource(R.string.questions_stat_votes), Modifier.weight(1f))
        StatCard(question.skips ?: 0, stringResource(R.string.questions_stat_skips), Modifier.weight(1f))
        StatCard(question.comments ?: 0, stringResource(R.string.questions_stat_comments), Modifier.weight(1f))
    }
}

@Composable
private fun StatCard(value: Int, label: String, modifier: Modifier) {
    val shape = RoundedCornerShape(16.dp)
    Column(
        modifier = modifier
            .shadow(2.dp, shape)
            .clip(shape)
            .background(MaterialTheme.colorScheme.surfaceVariant)
            .padding(vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Text(text = value.toString(), fontSize = 24.sp, fontWeight = FontWeight.Bold)
        Text(
            text = label.uppercase(),
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            color = secondaryTextColor()
        )
    }
}

@Composable
private fun CommentsButton(onClick: () -> Unit) {
    val shape = RoundedCornerShape(16.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(6.dp, shape, ambientColor = ElekColors.Blue, spotColor = ElekColors.Blue)
            .clip(shape)
            .background(ElekColors.Blue)
            .clickable(onClick = onClick)
            .padding(vertical = 14.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(Icons.Filled.ChatBubble, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
        Text(
            text = stringResource(R.string.questions_stat_comments),
            color = Color.White,
            fontSize = 16.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}
