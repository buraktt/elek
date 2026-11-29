package app.elek.elek.profile

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Divider
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.navigation.AppNavigator

@Composable
fun BlockedUsersScreen(nav: AppNavigator) {
    val viewModel = appViewModel { c -> BlockedUsersViewModel(c.api) }
    val state by viewModel.state.collectAsStateWithLifecycle()

    PagedListScaffold(
        title = stringResource(R.string.profile_blocked_title),
        state = state,
        onBack = nav::back,
        onRefresh = viewModel::refresh,
        onRetry = viewModel::retry
    ) {
        items(state.items, key = { it.id }) { user ->
            if (user.id == state.items.last().id) {
                LaunchedEffect(user.id) { viewModel.loadMore(user.id) }
            }
            Column(modifier = Modifier.fillMaxWidth()) {
                ListItem(
                    headlineContent = { Text(user.name) },
                    trailingContent = {
                        TextButton(onClick = { viewModel.unblock(user) }) {
                            Text(stringResource(R.string.profile_blocked_unblock), color = MaterialTheme.colorScheme.error)
                        }
                    }
                )
                Divider()
            }
        }
    }
}
