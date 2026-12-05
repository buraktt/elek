package app.elek.elek.question

import androidx.compose.foundation.layout.Box
import androidx.compose.material.ExperimentalMaterialApi
import androidx.compose.material.pullrefresh.PullRefreshIndicator
import androidx.compose.material.pullrefresh.pullRefresh
import androidx.compose.material.pullrefresh.rememberPullRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import app.elek.elek.ui.theme.ElekColors

/** Pull-to-refresh container (iOS `.refreshable`) around a scrollable [content]. */
@OptIn(ExperimentalMaterialApi::class)
@Composable
fun RefreshBox(isRefreshing: Boolean, onRefresh: () -> Unit, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    val refreshState = rememberPullRefreshState(isRefreshing, onRefresh)
    Box(modifier = modifier.pullRefresh(refreshState)) {
        content()
        PullRefreshIndicator(
            refreshing = isRefreshing,
            state = refreshState,
            modifier = Modifier.align(Alignment.TopCenter),
            backgroundColor = ElekColors.Surface,
            contentColor = ElekColors.PinkDeep
        )
    }
}
