package app.elek.elek.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.DismissDirection
import androidx.compose.material3.DismissValue
import androidx.compose.material3.Divider
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SwipeToDismiss
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDismissState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.FollowedUser
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ProfileImage

@Composable
fun FollowingScreen(nav: AppNavigator) {
    val viewModel = appViewModel { c -> FollowingViewModel(c.api) }
    val state by viewModel.state.collectAsStateWithLifecycle()

    PagedListScaffold(
        title = stringResource(R.string.profile_following_title),
        state = state,
        onBack = nav::back,
        onRefresh = viewModel::refresh,
        onRetry = viewModel::retry
    ) {
        items(state.items, key = { it.id }) { user ->
            if (user.id == state.items.last().id) {
                LaunchedEffect(user.id) { viewModel.loadMore(user.id) }
            }
            FollowingRow(user, onOpen = { nav.toProfile(user.userId) }, onUnfollow = { viewModel.unfollow(user.userId) })
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FollowingRow(user: FollowedUser, onOpen: () -> Unit, onUnfollow: () -> Unit) {
    val dismissState = rememberDismissState(confirmValueChange = {
        if (it == DismissValue.DismissedToStart) onUnfollow()
        false
    })
    SwipeToDismiss(
        state = dismissState,
        directions = setOf(DismissDirection.EndToStart),
        background = {
            Box(
                modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.error).padding(horizontal = 24.dp),
                contentAlignment = Alignment.CenterEnd
            ) {
                Icon(
                    Icons.Filled.Delete,
                    contentDescription = stringResource(R.string.profile_following_remove),
                    tint = MaterialTheme.colorScheme.onError
                )
            }
        },
        dismissContent = {
            Column(modifier = Modifier.background(MaterialTheme.colorScheme.background).fillMaxWidth().clickable(onClick = onOpen)) {
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    ProfileImage(user.profileImage, size = 40.dp, useThumbnail = true)
                    Column {
                        Text(user.name, style = MaterialTheme.typography.titleMedium)
                        Text(stringResource(R.string.profile_account_age, user.age), style = MaterialTheme.typography.bodyMedium)
                    }
                }
                Divider()
            }
        }
    )
}
