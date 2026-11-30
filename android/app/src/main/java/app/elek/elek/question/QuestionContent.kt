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
import androidx.compose.foundation.layout.PaddingValues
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
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.components.RaisedBox
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import app.elek.elek.ui.theme.mist
import java.util.Locale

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
        style = MaterialTheme.typography.headlineSmall,
        lineHeight = 32.sp,
        textAlign = TextAlign.Center,
        color = ElekColors.Ink,
        modifier = Modifier.fillMaxWidth().padding(top = ElekSpacing.Sm, start = ElekSpacing.Xs, end = ElekSpacing.Xs)
    )
    Column(verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md), modifier = Modifier.padding(top = ElekSpacing.Sm)) {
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
    PastelCard(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        tone = ElekColors.BlueMist,
        padding = PaddingValues(ElekSpacing.Md)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
        ) {
            ProfileImage(imageUrl = imageUrl, size = 40.dp)
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)) {
                Text(
                    text = stringResource(R.string.questions_asked_by),
                    style = MaterialTheme.typography.labelSmall,
                    color = ElekColors.InkSoft
                )
                Text(
                    text = name,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = ElekColors.Ink,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Icon(
                imageVector = Icons.Filled.ChevronRight,
                contentDescription = null,
                tint = ElekColors.InkFaint
            )
        }
    }
}

@Composable
private fun ChoiceCard(choice: Choice, question: Question, onClick: (() -> Unit)?) {
    val votes = choice.votes ?: 0
    val maxVotes = question.choices.maxOfOrNull { it.votes ?: 0 } ?: 0
    val percentage = votes.toFloat() / maxOf(question.votes ?: 0, 1) * 100
    val isWinning = votes == maxVotes && maxVotes > 0
    val isUserChoice = question.choice == choice.id
    val tone = when {
        isWinning -> ElekColors.Mint
        isUserChoice -> ElekColors.Pink
        else -> null
    }
    val shape = RoundedCornerShape(ElekRadius.Card)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(tone?.mist() ?: ElekColors.SurfaceMuted)
            .border(
                width = if (tone != null) 2.dp else 1.dp,
                color = tone ?: ElekColors.Hairline,
                shape = shape
            )
            .let { if (onClick != null) it.clickable(onClick = onClick) else it }
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
        ) {
            Text(
                text = choice.text,
                style = MaterialTheme.typography.bodyLarge,
                fontWeight = if (isWinning) FontWeight.SemiBold else FontWeight.Normal,
                color = ElekColors.Ink,
                modifier = Modifier.weight(1f).padding(vertical = 2.dp)
            )
            if (votes > 0) {
                Column(horizontalAlignment = Alignment.End, modifier = Modifier.widthIn(min = 65.dp)) {
                    Text(
                        text = String.format(Locale.US, "%.1f%%", percentage),
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = if (isWinning) ElekColors.MintDeep else ElekColors.Ink
                    )
                    Text(
                        text = stringResource(R.string.questions_votes, votes),
                        style = MaterialTheme.typography.labelSmall,
                        color = ElekColors.InkSoft,
                        modifier = Modifier.padding(top = ElekSpacing.Xs)
                    )
                }
            }
        }
        if (votes > 0) {
            val fraction by animateFloatAsState(percentage / 100f, tween(500), label = "choiceProgress")
            Box(
                modifier = Modifier
                    .padding(start = ElekSpacing.Lg, end = ElekSpacing.Lg, bottom = ElekSpacing.Md)
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(3.dp))
                    .background(ElekColors.Hairline)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(fraction.coerceIn(0f, 1f))
                        .height(6.dp)
                        .background(
                            when {
                                isWinning -> ElekColors.Mint
                                isUserChoice -> ElekColors.Pink
                                else -> ElekColors.Blue
                            }
                        )
                )
            }
        }
    }
}

@Composable
private fun ReactionRow(question: Question, onLike: () -> Unit, onDislike: () -> Unit, onToggleFollow: () -> Unit) {
    val following = question.isFollowing ?: false
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = ElekSpacing.Xs),
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md, Alignment.CenterHorizontally)
    ) {
        PillButton(
            label = stringResource(R.string.questions_mis),
            icon = R.drawable.img_fire,
            tone = if (question.reaction == "like") ElekColors.Mint else null,
            count = question.likes ?: 0,
            onClick = onLike
        )
        PillButton(
            label = stringResource(R.string.questions_pis),
            icon = R.drawable.img_poop,
            tone = if (question.reaction == "dislike") ElekColors.Blue else null,
            count = question.dislikes ?: 0,
            onClick = onDislike
        )
        PillButton(
            label = stringResource(if (following) R.string.common_unfollow else R.string.questions_follow),
            icon = R.drawable.img_footsteps,
            tone = if (following) ElekColors.Pink else null,
            count = 0,
            onClick = onToggleFollow
        )
    }
}

@Composable
private fun PillButton(label: String, icon: Int, tone: Color?, count: Int, onClick: () -> Unit) {
    val shape = RoundedCornerShape(ElekRadius.Pill)
    val active = tone != null
    val foreground = if (active) ElekColors.Ink else ElekColors.InkSoft
    Row(
        modifier = Modifier
            .clip(shape)
            .background(tone?.mist() ?: ElekColors.SurfaceMuted)
            .clickable(onClick = onClick)
            .padding(horizontal = ElekSpacing.Md, vertical = ElekSpacing.Md),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)
    ) {
        Image(
            painter = painterResource(icon),
            contentDescription = null,
            colorFilter = ColorFilter.tint(foreground),
            modifier = Modifier.size(18.dp)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.titleSmall,
            color = foreground
        )
        if (count > 0) {
            Text(
                text = count.toString(),
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = ElekColors.Ink,
                modifier = Modifier
                    .clip(CircleShape)
                    .background(ElekColors.Ink.copy(alpha = 0.08f))
                    .padding(horizontal = 6.dp, vertical = 2.dp)
            )
        }
    }
}

@Composable
private fun StatsRow(question: Question) {
    Row(horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md)) {
        StatCard(question.votes ?: 0, stringResource(R.string.questions_stat_votes), ElekColors.Pink, Modifier.weight(1f))
        StatCard(question.skips ?: 0, stringResource(R.string.questions_stat_skips), ElekColors.Blue, Modifier.weight(1f))
        StatCard(question.comments ?: 0, stringResource(R.string.questions_stat_comments), ElekColors.Lilac, Modifier.weight(1f))
    }
}

@Composable
private fun StatCard(value: Int, label: String, tone: Color, modifier: Modifier) {
    val shape = RoundedCornerShape(ElekRadius.Card)
    Column(
        modifier = modifier
            .clip(shape)
            .background(tone.mist())
            .padding(vertical = ElekSpacing.Lg),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)
    ) {
        Text(
            text = value.toString(),
            style = MaterialTheme.typography.titleLarge,
            color = ElekColors.Ink
        )
        Text(
            text = label.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = ElekColors.InkSoft
        )
    }
}

@Composable
private fun CommentsButton(onClick: () -> Unit) {
    RaisedBox(boxColor = ElekColors.Pink, modifier = Modifier.clickable(onClick = onClick)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(vertical = ElekSpacing.Md),
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = Icons.Filled.ChatBubble,
                contentDescription = null,
                tint = ElekColors.Ink,
                modifier = Modifier.size(16.dp)
            )
            Text(
                text = stringResource(R.string.questions_stat_comments),
                style = MaterialTheme.typography.titleMedium,
                color = ElekColors.Ink
            )
        }
    }
}
