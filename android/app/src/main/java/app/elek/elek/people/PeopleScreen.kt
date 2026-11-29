package app.elek.elek.people

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.ExperimentalMaterialApi
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowRight
import androidx.compose.material.pullrefresh.PullRefreshIndicator
import androidx.compose.material.pullrefresh.pullRefresh
import androidx.compose.material.pullrefresh.rememberPullRefreshState
import androidx.compose.material3.Divider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.SimilarUser
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.EmptyView
import app.elek.elek.ui.components.ErrorWithRetry
import app.elek.elek.ui.components.LoadingView
import app.elek.elek.ui.components.ProfileImage

/** "onlar" tab: users with similar taste (iOS `PeopleView`). */
@OptIn(ExperimentalMaterialApi::class)
@Composable
fun PeopleScreen(nav: AppNavigator) {
    val vm = appViewModel { c -> PeopleViewModel(c.api) }
    val state by vm.state.collectAsStateWithLifecycle()
    val refreshState = rememberPullRefreshState(refreshing = state.isRefreshing, onRefresh = vm::refresh)

    Column(modifier = Modifier.fillMaxSize()) {
        ElekTopBar(title = stringResource(R.string.common_people), onBack = null)
        Box(modifier = Modifier.fillMaxSize().pullRefresh(refreshState)) {
            if (state.isLoading) {
                LoadingView()
            } else {
                LazyColumn(modifier = Modifier.fillMaxSize()) {
                    if (state.errorMessage != null) {
                        item {
                            Box(Modifier.fillParentMaxSize()) {
                                ErrorWithRetry(
                                    message = state.errorMessage.orEmpty().ifBlank { stringResource(R.string.common_unknown_error) },
                                    onRetry = vm::load
                                )
                            }
                        }
                    } else if (state.users.isEmpty()) {
                        item { Box(Modifier.fillParentMaxSize()) { EmptyView(stringResource(R.string.common_no_items_yet)) } }
                    } else {
                        items(state.users, key = { it.id }) { user ->
                            PersonRow(user, onClick = { nav.toProfile(user.id) })
                            Divider()
                        }
                    }
                }
            }
            PullRefreshIndicator(state.isRefreshing, refreshState, Modifier.align(Alignment.TopCenter))
        }
    }
}

@Composable
private fun PersonRow(user: SimilarUser, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surfaceVariant)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        ProfileImage(imageUrl = user.profileImage, size = 40.dp, useThumbnail = true)
        Column(modifier = Modifier.weight(1f)) {
            Text(text = user.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            Text(text = stringResource(R.string.main_people_age, user.age), style = MaterialTheme.typography.bodyMedium)
        }
        Icon(Icons.Filled.KeyboardArrowRight, contentDescription = null, tint = MaterialTheme.colorScheme.outline)
    }
}
