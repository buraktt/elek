package app.elek.elek.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material.ExperimentalMaterialApi
import androidx.compose.material.pullrefresh.PullRefreshIndicator
import androidx.compose.material.pullrefresh.PullRefreshState
import androidx.compose.material.pullrefresh.pullRefresh
import androidx.compose.material.pullrefresh.rememberPullRefreshState
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import app.elek.elek.R
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.EmptyView
import app.elek.elek.ui.components.ErrorWithRetry
import app.elek.elek.ui.components.LoadingView
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

/** Top bar, pull-to-refresh and loading/empty/error states shared by the paged user lists. */
@OptIn(ExperimentalMaterialApi::class)
@Composable
fun <T> PagedListScaffold(
    title: String,
    state: PagedListState<T>,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onRetry: () -> Unit,
    content: LazyListScope.() -> Unit
) {
    val pullState = rememberPullRefreshState(state.isRefreshing, onRefresh)
    Scaffold(
        containerColor = Color.Transparent,
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        topBar = { ElekTopBar(title = "", onBack = onBack) }
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            ElekScreenHeader(title = title, accent = ElekColors.Lilac)
            PagedContent(state, pullState, onRetry, content)
        }
    }
}

@OptIn(ExperimentalMaterialApi::class)
@Composable
private fun <T> PagedContent(
    state: PagedListState<T>,
    pullState: PullRefreshState,
    onRetry: () -> Unit,
    content: LazyListScope.() -> Unit
) {
    Box(modifier = Modifier.fillMaxSize().pullRefresh(pullState)) {
        when {
            state.items.isEmpty() && state.errorMessage != null -> ErrorWithRetry(state.errorMessage, onRetry)

            state.items.isEmpty() && !state.hasLoaded -> LoadingView()

            state.items.isEmpty() -> LazyColumn(modifier = Modifier.fillMaxSize()) {
                item { Box(Modifier.fillParentMaxSize()) { EmptyView(stringResource(R.string.common_no_items_yet)) } }
            }

            else -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
                verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md),
                content = content
            )
        }
        PullRefreshIndicator(
            refreshing = state.isRefreshing,
            state = pullState,
            modifier = Modifier.align(Alignment.TopCenter),
            backgroundColor = ElekColors.Surface,
            contentColor = ElekColors.PinkDeep
        )
    }
}
