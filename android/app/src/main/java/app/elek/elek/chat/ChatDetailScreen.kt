package app.elek.elek.chat

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.common.appViewModel
import app.elek.elek.data.Message
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.bubbles.BubbleList
import app.elek.elek.ui.bubbles.InputBar
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/** One conversation with reply-to and paging (iOS `ChatDetailScreen`). */
@Composable
fun ChatDetailScreen(chatId: String, nav: AppNavigator) {
    val container = LocalAppContainer.current
    val viewModel = appViewModel(key = chatId) { c -> ChatDetailViewModel(c.api, c.events, chatId) { c.userStore.user.value?.id } }
    val state by viewModel.state.collectAsStateWithLifecycle()
    val user by container.userStore.user.collectAsStateWithLifecycle()
    val youLabel = stringResource(R.string.chat_detail_you)
    val userLabel = stringResource(R.string.chat_detail_user)

    CurrentChatTracker(chatId)

    val items = remember(state.messages, state.participant, user?.id, youLabel, userLabel) {
        state.messages.toBubbleItems(user?.id, state.participant?.name, youLabel, userLabel)
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            val participant = state.participant
            ElekTopBar(
                title = "",
                onBack = nav::back,
                actions = {
                    if (participant == null) {
                        CircularProgressIndicator(
                            modifier = Modifier.padding(end = ElekSpacing.Lg).size(24.dp),
                            color = ElekColors.PinkDeep,
                            strokeWidth = 2.dp
                        )
                    } else {
                        ProfileImage(
                            imageUrl = participant.profileImage,
                            size = 30.dp,
                            useThumbnail = true,
                            modifier = Modifier
                                .padding(end = ElekSpacing.Lg)
                                .clickable { nav.toProfile(participant.userId) }
                        )
                    }
                }
            )
        }
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize().imePadding()) {
            ElekScreenHeader(
                title = state.participant?.name ?: stringResource(R.string.chat_detail_user),
                accent = ElekColors.Pink
            )
            BubbleList(
                items = items,
                currentUserId = user?.id,
                isLoading = state.isLoading,
                canLoadMore = state.canLoadMore,
                onLoadMore = viewModel::fetchMoreMessages,
                onAvatarClick = nav::toProfile,
                bubbleOnly = true,
                showHighlight = { index, list -> list[index].highlight != null },
                onReply = { viewModel.selectMessageToReply(it.id) },
                modifier = Modifier.weight(1f)
            )
            AnimatedVisibility(
                visible = state.replyingTo != null,
                enter = expandVertically() + fadeIn(),
                exit = shrinkVertically() + fadeOut()
            ) {
                state.replyingTo?.let {
                    ReplyPreview(
                        message = it,
                        senderName = if (it.senderId == user?.id) youLabel else state.participant?.name ?: userLabel,
                        onCancel = viewModel::cancelReply
                    )
                }
            }
            InputBar(
                placeholder = stringResource(R.string.chat_detail_enter_message),
                text = state.messageText,
                onTextChange = viewModel::onTextChange,
                onSend = viewModel::sendMessage
            )
        }
    }
}

/** Publishes the chat on screen so pushes for it are suppressed while it is visible (iOS onAppear/onDisappear). */
@Composable
private fun CurrentChatTracker(chatId: String) {
    val navigationState = LocalAppContainer.current.navigationState
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    DisposableEffect(lifecycle, chatId) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> navigationState.currentChatId = chatId
                Lifecycle.Event.ON_PAUSE -> if (navigationState.currentChatId == chatId) navigationState.currentChatId = null
                else -> Unit
            }
        }
        lifecycle.addObserver(observer)
        onDispose {
            lifecycle.removeObserver(observer)
            if (navigationState.currentChatId == chatId) navigationState.currentChatId = null
        }
    }
}

/** The message being replied to, shown above the input bar: muted card, blue rail, deep blue name. */
@Composable
private fun ReplyPreview(message: Message, senderName: String, onCancel: () -> Unit) {
    val shape = RoundedCornerShape(ElekRadius.Button)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = ElekSpacing.Lg)
            .padding(bottom = ElekSpacing.Sm)
            .height(IntrinsicSize.Min)
            .clip(shape)
            .background(ElekColors.SurfaceMuted)
            .border(1.dp, ElekColors.Hairline, shape)
            .padding(horizontal = ElekSpacing.Md, vertical = ElekSpacing.Sm),
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .width(4.dp)
                .fillMaxHeight()
                .clip(RoundedCornerShape(ElekRadius.Pill))
                .background(ElekColors.BlueDeep)
        )
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)) {
            Text(
                text = senderName,
                color = ElekColors.BlueDeep,
                style = MaterialTheme.typography.labelMedium,
                maxLines = 1
            )
            Text(
                text = message.content,
                color = ElekColors.InkSoft,
                style = MaterialTheme.typography.bodySmall,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis
            )
        }
        IconButton(
            onClick = onCancel,
            modifier = Modifier
                .size(26.dp)
                .clip(CircleShape)
                .background(ElekColors.Hairline)
        ) {
            Icon(
                imageVector = Icons.Filled.Close,
                contentDescription = stringResource(R.string.chat_detail_close),
                tint = ElekColors.Ink,
                modifier = Modifier.size(14.dp)
            )
        }
    }
}
