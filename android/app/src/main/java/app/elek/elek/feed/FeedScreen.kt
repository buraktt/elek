package app.elek.elek.feed

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.HomeTab
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.question.OnScreenAppear
import app.elek.elek.question.RefreshBox
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/** The feed tab: activity of followed people, newest first, loads older items while scrolling. */
@Composable
fun FeedScreen(nav: AppNavigator) {
    val vm = appViewModel { c -> FeedViewModel(c.api) }
    val state by vm.state.collectAsStateWithLifecycle()
    val listState = rememberLazyListState()

    OnScreenAppear(HomeTab.FEED, vm::onAppear)
    LaunchedEffect(state.scrollToTopTick) {
        if (state.scrollToTopTick > 0) listState.animateScrollToItem(0)
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            ElekScreenHeader(
                title = stringResource(R.string.feed_feed_title),
                modifier = Modifier.statusBarsPadding(),
                accent = ElekColors.Blue
            )
        }
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize()) {
            RefreshBox(isRefreshing = state.isRefreshing, onRefresh = vm::refresh, modifier = Modifier.fillMaxSize()) {
                LazyColumn(
                    state = listState,
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
                    verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
                ) {
                    if (state.items.isEmpty()) {
                        item { EmptyFeed(isLoading = state.isLoading, modifier = Modifier.fillParentMaxSize()) }
                    }
                    items(state.items, key = { it.id }) { item ->
                        Column {
                            FeedItemRow(item, nav)
                            if (item.id == state.separatorId) OlderItemsSeparator()
                        }
                        if (item.id == state.items.last().id) LaunchedEffect(item.id) { vm.loadMore() }
                    }
                }
            }
            if (state.newItemsCount > 0) {
                Text(
                    text = stringResource(R.string.feed_new_items, state.newItemsCount),
                    style = MaterialTheme.typography.labelLarge,
                    color = ElekColors.Ink,
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(ElekSpacing.Lg)
                        .clip(RoundedCornerShape(ElekRadius.Pill))
                        .background(ElekColors.Pink)
                        .clickable(onClick = vm::refresh)
                        .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md)
                )
            }
        }
    }
}

@Composable
private fun EmptyFeed(isLoading: Boolean, modifier: Modifier) {
    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md, Alignment.CenterVertically)
    ) {
        if (isLoading) {
            CircularProgressIndicator(color = ElekColors.PinkDeep, strokeWidth = 3.dp)
        } else {
            Image(
                painter = painterResource(R.drawable.img_wind),
                contentDescription = null,
                colorFilter = ColorFilter.tint(ElekColors.InkFaint),
                modifier = Modifier.size(100.dp)
            )
            Text(
                text = stringResource(R.string.warnings_no_feed_items),
                style = MaterialTheme.typography.bodyLarge,
                color = ElekColors.InkSoft
            )
        }
    }
}

/** Divider between the freshly refreshed items and the older ones. */
@Composable
private fun OlderItemsSeparator() {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = ElekSpacing.Sm),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(modifier = Modifier.weight(1f).height(1.dp).background(ElekColors.Hairline))
        Row(
            modifier = Modifier.padding(horizontal = ElekSpacing.Sm),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)
        ) {
            Text(
                text = stringResource(R.string.feed_older_items),
                style = MaterialTheme.typography.bodySmall,
                color = ElekColors.InkSoft
            )
            Icon(
                imageVector = Icons.Filled.KeyboardArrowDown,
                contentDescription = null,
                tint = ElekColors.InkSoft,
                modifier = Modifier.size(16.dp)
            )
        }
        Box(modifier = Modifier.weight(1f).height(1.dp).background(ElekColors.Hairline))
    }
}
