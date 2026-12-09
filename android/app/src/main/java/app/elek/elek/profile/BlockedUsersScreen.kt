package app.elek.elek.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

@Composable
fun BlockedUsersScreen(nav: AppNavigator) {
    val viewModel = appViewModel { c -> BlockedUsersViewModel(c.api) }
    val state by viewModel.state.collectAsStateWithLifecycle()

    PagedListScaffold(
        title = stringResource(R.string.blocked_users_blocked_users_title),
        state = state,
        onBack = nav::back,
        onRefresh = viewModel::refresh,
        onRetry = viewModel::retry
    ) {
        items(state.items, key = { it.id }) { user ->
            if (user.id == state.items.last().id) {
                LaunchedEffect(user.id) { viewModel.loadMore(user.id) }
            }
            BlockedRow(name = user.name, profileImage = user.profileImage, onUnblock = { viewModel.unblock(user) })
        }
    }
}

/** One blocked person as a pastel card with the unblock action in the deep blue tone. */
@Composable
private fun BlockedRow(name: String, profileImage: String?, onUnblock: () -> Unit) {
    PastelCard(
        modifier = Modifier.fillMaxWidth(),
        padding = PaddingValues(ElekSpacing.Lg)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md),
            verticalAlignment = Alignment.CenterVertically
        ) {
            ProfileImage(imageUrl = profileImage, size = 40.dp, useThumbnail = true)
            Text(
                text = name,
                style = MaterialTheme.typography.titleMedium,
                color = ElekColors.Ink,
                modifier = Modifier.weight(1f)
            )
            TextButton(onClick = onUnblock) {
                Text(
                    text = stringResource(R.string.blocked_users_unblock),
                    style = MaterialTheme.typography.labelLarge,
                    color = ElekColors.BlueDeep
                )
            }
        }
    }
}
