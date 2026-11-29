package app.elek.elek.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.common.appViewModel
import app.elek.elek.common.parseIsoDate
import app.elek.elek.data.Chat
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filter

private const val LOAD_MORE_THRESHOLD = 5
private val Cyan = Color(0xFF32ADE6)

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

    Column(modifier = Modifier.fillMaxSize()) {
        Text(
            text = stringResource(R.string.chat_title),
            fontSize = 28.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 16.dp)
        )
        if (state.chats.isEmpty() && !state.isLoading) {
            EmptyChats()
        } else {
            LazyColumn(
                state = listState,
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                itemsIndexed(state.chats, key = { _, chat -> chat.id }) { _, chat ->
                    ChatListItem(chat = chat, currentUserId = user?.id, onClick = { nav.toChat(chat.id) })
                }
                if (state.isLoading) {
                    item(key = "loading") {
                        Box(modifier = Modifier.fillMaxWidth().padding(vertical = 20.dp), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator()
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun EmptyChats() {
    Column(
        modifier = Modifier.fillMaxSize(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically)
    ) {
        Icon(Icons.Filled.ChatBubbleOutline, contentDescription = null, tint = ElekColors.Gray, modifier = Modifier.size(48.dp))
        Text(stringResource(R.string.chat_empty_title), fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
        Text(
            stringResource(R.string.chat_empty_subtitle),
            fontSize = 14.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
private fun ChatListItem(chat: Chat, currentUserId: String?, onClick: () -> Unit) {
    val participant = chat.otherParticipant(currentUserId)
    val unread = chat.isUnread(currentUserId)
    val background = if (unread) ElekColors.Blue.copy(alpha = 0.08f) else MaterialTheme.colorScheme.surfaceVariant
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(background, RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        ProfileImage(imageUrl = participant?.profileImage, size = 48.dp, useThumbnail = true)
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = participant?.name ?: stringResource(R.string.chat_unknown_user),
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    text = chatDateLabel(chat.updatedAt),
                    fontSize = 13.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = chat.lastMessageContent ?: stringResource(R.string.chat_no_messages),
                    fontSize = 14.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                if (unread) {
                    Spacer(
                        modifier = Modifier
                            .size(8.dp)
                            .background(Brush.linearGradient(listOf(ElekColors.Blue, Cyan)), CircleShape)
                    )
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
