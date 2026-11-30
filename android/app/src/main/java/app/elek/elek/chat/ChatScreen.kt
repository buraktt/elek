package app.elek.elek.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.common.appViewModel
import app.elek.elek.common.parseIsoDate
import app.elek.elek.data.Chat
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filter

private const val LOAD_MORE_THRESHOLD = 5

/** Chat list tab (iOS `ChatScreen`). */
@Composable
fun ChatScreen(nav: AppNavigator) {
    val container = LocalAppContainer.current
    val viewModel = appViewModel { ChatListViewModel(it.api, it.events) }
    val state by viewModel.state.collectAsStateWithLifecycle()
    val user by container.userStore.user.collectAsStateWithLifecycle()
    val listState = rememberLazyListState()

    val lifecycle = LocalLifecycleOwner.current.lifecycle
    DisposableEffect(lifecycle) {
        var first = true
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                if (first) first = false else viewModel.refresh()
            }
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }
    LaunchedEffect(state.chats.size) {
        snapshotFlow { listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0 }
            .distinctUntilChanged()
            .filter { it >= state.chats.size - LOAD_MORE_THRESHOLD }
            .collect { viewModel.loadMore() }
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            ElekScreenHeader(
                title = stringResource(R.string.chat_title),
                modifier = Modifier.statusBarsPadding(),
                accent = ElekColors.Pink
            )
        }
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize()) {
            if (state.chats.isEmpty() && !state.isLoading) {
                EmptyChats()
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Sm),
                    verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
                ) {
                    itemsIndexed(state.chats, key = { _, chat -> chat.id }) { _, chat ->
                        ChatListItem(chat = chat, currentUserId = user?.id, onClick = { nav.toChat(chat.id) })
                    }
                    if (state.isLoading) {
                        item(key = "loading") {
                            Box(
                                modifier = Modifier.fillMaxWidth().padding(vertical = ElekSpacing.Xl),
                                contentAlignment = Alignment.Center
                            ) {
                                CircularProgressIndicator(color = ElekColors.PinkDeep, strokeWidth = 3.dp)
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Empty list illustration on a soft blue pastel circle so the pink list keeps its cool accent. */
@Composable
private fun EmptyChats() {
    Column(
        modifier = Modifier.fillMaxSize().padding(ElekSpacing.Lg),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md, Alignment.CenterVertically)
    ) {
        Box(
            modifier = Modifier.size(88.dp).clip(CircleShape).background(ElekColors.BlueMist),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.ChatBubbleOutline,
                contentDescription = null,
                tint = ElekColors.BlueDeep,
                modifier = Modifier.size(40.dp)
            )
        }
        Text(
            text = stringResource(R.string.chat_empty_title),
            style = MaterialTheme.typography.titleLarge,
            color = ElekColors.Ink
        )
        Text(
            text = stringResource(R.string.chat_empty_subtitle),
            style = MaterialTheme.typography.bodyMedium,
            color = ElekColors.InkSoft
        )
    }
}

/** One conversation: unread chats get the pink mist card, a ringed avatar and the deep pink dot. */
@Composable
private fun ChatListItem(chat: Chat, currentUserId: String?, onClick: () -> Unit) {
    val participant = chat.otherParticipant(currentUserId)
    val unread = chat.isUnread(currentUserId)
    PastelCard(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        tone = if (unread) ElekColors.PinkMist else ElekColors.Surface,
        padding = PaddingValues(ElekSpacing.Md)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md),
            verticalAlignment = Alignment.CenterVertically
        ) {
            ProfileImage(imageUrl = participant?.profileImage, size = 48.dp, useThumbnail = true, ring = unread)
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = participant?.name ?: stringResource(R.string.chat_unknown_user),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = ElekColors.Ink,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = chatDateLabel(chat.updatedAt),
                        style = MaterialTheme.typography.bodySmall,
                        color = ElekColors.InkSoft
                    )
                }
                Row(
                    horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = chat.lastMessageContent ?: stringResource(R.string.chat_no_messages),
                        style = MaterialTheme.typography.bodyMedium,
                        color = ElekColors.InkSoft,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    if (unread) {
                        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(ElekColors.PinkDeep))
                    }
                }
            }
        }
    }
}

@Composable
private fun chatDateLabel(isoDate: String): String {
    val date = isoDate.parseIsoDate() ?: return ""
    val context = LocalContext.current
    return when (chatDay(date)) {
        ChatDay.TODAY -> android.text.format.DateFormat.getTimeFormat(context).format(date)
        ChatDay.YESTERDAY -> stringResource(R.string.chat_yesterday)
        ChatDay.OTHER -> java.text.DateFormat.getDateInstance(java.text.DateFormat.SHORT).format(date)
    }
}
