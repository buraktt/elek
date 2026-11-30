package app.elek.elek.ui.bubbles

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.elek.elek.R
import app.elek.elek.common.timeAgoDisplay
import app.elek.elek.common.toHourAndMinute
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.launch

private const val LOAD_MORE_THRESHOLD = 3
private const val NEAR_BOTTOM_ITEMS = 2
private val AvatarSize = 30.dp

/**
 * Inverted list of bubbles: newest at the bottom, older pages load when scrolling up, day headers float
 * and the list follows new messages (iOS `BubbleListView`).
 */
@Composable
fun BubbleList(
    items: List<BubbleItem>,
    currentUserId: String?,
    isLoading: Boolean,
    canLoadMore: Boolean,
    onLoadMore: () -> Unit,
    onAvatarClick: (String) -> Unit,
    modifier: Modifier = Modifier,
    bubbleOnly: Boolean = false,
    showHighlight: (Int, List<BubbleItem>) -> Boolean = { _, _ -> true },
    onReply: ((BubbleItem) -> Unit)? = null
) {
    val sorted = remember(items) { items.sortedNewestFirst() }
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    ScrollToNewest(listState, sorted, currentUserId)
    LoadMoreEffect(listState, sorted.size, canLoadMore, isLoading, onLoadMore)

    val floating by remember(sorted) {
        derivedStateOf { floatingHeaderItem(sorted, listState.layoutInfo.visibleItemsInfo.map { it.key }) }
    }
    val showScrollToBottom by remember { derivedStateOf { listState.firstVisibleItemIndex > NEAR_BOTTOM_ITEMS } }

    Box(modifier = modifier.fillMaxSize()) {
        if (sorted.isEmpty()) {
            EmptyState(isLoading)
        } else {
            LazyColumn(
                state = listState,
                reverseLayout = true,
                contentPadding = PaddingValues(vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                sorted.forEachIndexed { index, item ->
                    item(key = item.id) {
                        BubbleRow(
                            item = item,
                            isCurrentUser = item.authorId == currentUserId,
                            showAvatarAndTail = !bubbleOnly && shouldShowAvatarAndTail(index, sorted),
                            showHighlight = showHighlight(index, sorted),
                            bubbleOnly = bubbleOnly,
                            onAvatarClick = onAvatarClick,
                            onReply = onReply
                        )
                    }
                    if (shouldShowDateHeader(index, sorted)) {
                        item(key = dateHeaderKey(item)) { DateHeader(item.createdAt.timeAgoDisplay()) }
                    }
                }
                if (isLoading) {
                    item(key = "loading") { LoadingRow() }
                }
            }
            floating?.let {
                DateHeader(it.createdAt.timeAgoDisplay(), Modifier.align(Alignment.TopCenter).padding(top = 8.dp))
            }
            if (showScrollToBottom) {
                ScrollToBottomButton(
                    onClick = { scope.launch { listState.animateScrollToItem(0) } },
                    modifier = Modifier.align(Alignment.BottomEnd).padding(12.dp)
                )
            }
        }
    }
}

@Composable
private fun ScrollToNewest(listState: LazyListState, sorted: List<BubbleItem>, currentUserId: String?) {
    val newest = sorted.firstOrNull()
    var previousNewestId by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(newest?.id) {
        val previous = previousNewestId
        previousNewestId = newest?.id
        if (previous != null && newest != null &&
            (newest.authorId == currentUserId || listState.firstVisibleItemIndex <= NEAR_BOTTOM_ITEMS)
        ) {
            listState.animateScrollToItem(0)
        }
    }
}

@Composable
private fun LoadMoreEffect(listState: LazyListState, count: Int, canLoadMore: Boolean, isLoading: Boolean, onLoadMore: () -> Unit) {
    if (!canLoadMore || isLoading) return
    LaunchedEffect(count, canLoadMore, isLoading) {
        snapshotFlow { listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0 }
            .distinctUntilChanged()
            .filter { count > 0 && it >= listState.layoutInfo.totalItemsCount - 1 - LOAD_MORE_THRESHOLD }
            .collect { onLoadMore() }
    }
}

@Composable
private fun EmptyState(isLoading: Boolean) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        if (isLoading) {
            CircularProgressIndicator(
                color = ElekColors.PinkDeep,
                strokeWidth = 3.dp,
                modifier = Modifier.padding(ElekSpacing.Lg)
            )
        } else {
            Text(
                text = stringResource(R.string.common_no_items_yet),
                style = MaterialTheme.typography.bodyMedium,
                color = ElekColors.InkSoft,
                modifier = Modifier.padding(ElekSpacing.Lg)
            )
        }
    }
}

@Composable
private fun LoadingRow() {
    Box(modifier = Modifier.fillMaxWidth().padding(ElekSpacing.Lg), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(
            color = ElekColors.PinkDeep,
            strokeWidth = 3.dp,
            modifier = Modifier.size(28.dp)
        )
    }
}

/** Rounded pastel day pill (iOS `HeaderView`). */
@Composable
fun DateHeader(text: String, modifier: Modifier = Modifier) {
    Box(modifier = modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
            color = ElekColors.InkSoft,
            modifier = Modifier
                .clip(RoundedCornerShape(ElekRadius.Pill))
                .background(ElekColors.BlueMist)
                .padding(horizontal = ElekSpacing.Md, vertical = ElekSpacing.Sm)
        )
    }
}

@Composable
private fun ScrollToBottomButton(onClick: () -> Unit, modifier: Modifier = Modifier) {
    Surface(
        onClick = onClick,
        shape = CircleShape,
        color = ElekColors.Surface,
        contentColor = ElekColors.Ink,
        border = BorderStroke(1.dp, ElekColors.Hairline),
        shadowElevation = 2.dp,
        modifier = modifier.size(40.dp)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(Icons.Filled.KeyboardArrowDown, contentDescription = null, tint = ElekColors.InkSoft)
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun BubbleRow(
    item: BubbleItem,
    isCurrentUser: Boolean,
    showAvatarAndTail: Boolean,
    showHighlight: Boolean,
    bubbleOnly: Boolean,
    onAvatarClick: (String) -> Unit,
    onReply: ((BubbleItem) -> Unit)?
) {
    var menuOpen by remember { mutableStateOf(false) }
    val haptics = LocalHapticFeedback.current
    val avatar: @Composable () -> Unit = {
        if (showAvatarAndTail) {
            ProfileImage(
                imageUrl = item.profileImageUrl,
                size = AvatarSize,
                useThumbnail = true,
                modifier = Modifier.clickable { onAvatarClick(item.authorId) }
            )
        } else if (!bubbleOnly) {
            Box(Modifier.size(AvatarSize))
        }
    }
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp, if (isCurrentUser) Alignment.End else Alignment.Start),
        verticalAlignment = Alignment.Bottom
    ) {
        if (!isCurrentUser) avatar()
        Box {
            val bubbleModifier = if (onReply == null) {
                Modifier
            } else {
                Modifier.combinedClickable(onClick = {}, onLongClick = {
                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                    menuOpen = true
                })
            }
            MessageBubble(
                text = item.text,
                isCurrentUser = isCurrentUser,
                modifier = bubbleModifier,
                username = item.displayName,
                highlight = item.highlight.takeIf { showHighlight },
                time = item.createdAt.toHourAndMinute(),
                showTail = showAvatarAndTail
            )
            if (onReply != null) {
                DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                    DropdownMenuItem(
                        text = { Text(stringResource(R.string.chat_reply)) },
                        onClick = {
                            menuOpen = false
                            onReply(item)
                        }
                    )
                }
            }
        }
        if (isCurrentUser) avatar()
    }
}
