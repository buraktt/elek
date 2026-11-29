package app.elek.elek.profile

import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Divider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.Badge
import app.elek.elek.data.info
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.ErrorWithRetry
import app.elek.elek.ui.components.LoadingView

@Composable
fun BadgesScreen(userId: String, nav: AppNavigator) {
    val viewModel = appViewModel(key = "badges-$userId") { c -> BadgesViewModel(c.api, userId) }
    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold(topBar = { ElekTopBar(title = stringResource(R.string.profile_badges_title), onBack = nav::back) }) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            when {
                state.isLoading -> LoadingView()

                state.errorMessage != null ->
                    ErrorWithRetry(stringResource(R.string.profile_badges_error, state.errorMessage.orEmpty()), onRetry = viewModel::load)

                else -> LazyColumn(modifier = Modifier.fillMaxSize()) {
                    if (state.expiring.isNotEmpty()) {
                        item { SectionHeader(stringResource(R.string.profile_badges_expiring)) }
                        items(state.expiring, key = { "expiring-${it.badge}" }) { BadgeRow(it) { nav.toBadgeDetail(it.badge) } }
                    }
                    if (state.permanent.isNotEmpty()) {
                        item { SectionHeader(stringResource(R.string.profile_badges_permanent)) }
                        items(state.permanent, key = { "permanent-${it.badge}" }) { BadgeRow(it) { nav.toBadgeDetail(it.badge) } }
                    }
                }
            }
        }
    }
}

@Composable
private fun SectionHeader(title: String) {
    Text(
        text = title,
        style = MaterialTheme.typography.labelLarge,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)
    )
}

@Composable
private fun BadgeRow(badge: Badge, onClick: () -> Unit) {
    Column(modifier = Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        Row(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Image(painterResource(badge.info.image), contentDescription = null, modifier = Modifier.size(30.dp))
            Column {
                Text(badge.badge, style = MaterialTheme.typography.bodyLarge)
                badge.expiresAt?.let {
                    Text(
                        text = stringResource(R.string.profile_badges_expires, formatBadgeDate(it)),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
        Divider()
    }
}
