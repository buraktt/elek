package app.elek.elek.profile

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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.KeyboardArrowRight
import androidx.compose.material3.DismissDirection
import androidx.compose.material3.DismissValue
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.FollowedUser
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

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
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .clip(RoundedCornerShape(ElekRadius.Card))
                    .background(ElekColors.PinkSoft)
                    .padding(horizontal = ElekSpacing.Xl),
                horizontalArrangement = Arrangement.End,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Filled.Delete,
                    contentDescription = stringResource(R.string.profile_following_remove),
                    tint = ElekColors.PinkDeep
                )
            }
        },
        dismissContent = {
            PastelCard(
                modifier = Modifier.fillMaxWidth().clickable(onClick = onOpen),
                padding = PaddingValues(ElekSpacing.Lg)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ProfileImage(imageUrl = user.profileImage, size = 40.dp, useThumbnail = true)
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)) {
                        Text(
                            text = user.name,
                            style = MaterialTheme.typography.titleMedium,
                            color = ElekColors.Ink
                        )
                        Text(
                            text = stringResource(R.string.profile_account_age, user.age),
                            style = MaterialTheme.typography.bodySmall,
                            color = ElekColors.InkSoft
                        )
                    }
                    Icon(
                        imageVector = Icons.Filled.KeyboardArrowRight,
                        contentDescription = null,
                        tint = ElekColors.InkFaint
                    )
                }
            }
        }
    )
}
