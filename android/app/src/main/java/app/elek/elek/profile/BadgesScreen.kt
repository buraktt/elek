package app.elek.elek.profile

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowRight
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.Badge
import app.elek.elek.data.info
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.ErrorWithRetry
import app.elek.elek.ui.components.LoadingView
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.SectionLabel
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

@Composable
fun BadgesScreen(userId: String, nav: AppNavigator) {
    val viewModel = appViewModel(key = "badges-$userId") { c -> BadgesViewModel(c.api, userId) }
    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold(
        containerColor = Color.Transparent,
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        topBar = { ElekTopBar(title = "", onBack = nav::back) }
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            ElekScreenHeader(
                title = stringResource(R.string.profile_badges_title),
                accent = ElekColors.Lemon
            )
            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                when {
                    state.isLoading -> LoadingView()

                    state.errorMessage != null ->
                        ErrorWithRetry(stringResource(R.string.profile_badges_error, state.errorMessage.orEmpty()), onRetry = viewModel::load)

                    else -> LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
                        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
                    ) {
                        if (state.expiring.isNotEmpty()) {
                            item { SectionHeader(stringResource(R.string.profile_badges_expiring)) }
                            items(state.expiring, key = { "expiring-${it.badge}" }) {
                                BadgeRow(it, tone = ElekColors.LemonMist) { nav.toBadgeDetail(it.badge) }
                            }
                        }
                        if (state.permanent.isNotEmpty()) {
                            item { SectionHeader(stringResource(R.string.profile_badges_permanent)) }
                            items(state.permanent, key = { "permanent-${it.badge}" }) {
                                BadgeRow(it, tone = ElekColors.LilacMist) { nav.toBadgeDetail(it.badge) }
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Section label between the badge groups: hand font in the soft ink tone. */
@Composable
private fun SectionHeader(title: String) {
    SectionLabel(text = title, modifier = Modifier.padding(horizontal = 0.dp))
}

/** One badge as a tinted card: the artwork on a white circle, name and expiry, faint chevron. */
@Composable
private fun BadgeRow(badge: Badge, tone: Color, onClick: () -> Unit) {
    PastelCard(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        tone = tone,
        padding = PaddingValues(ElekSpacing.Lg)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier.size(44.dp).clip(CircleShape).background(ElekColors.Surface),
                contentAlignment = Alignment.Center
            ) {
                Image(painter = painterResource(badge.info.image), contentDescription = null, modifier = Modifier.size(28.dp))
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)) {
                Text(text = badge.badge, style = MaterialTheme.typography.titleMedium, color = ElekColors.Ink)
                badge.expiresAt?.let {
                    Text(
                        text = stringResource(R.string.profile_badges_expires, formatBadgeDate(it)),
                        style = MaterialTheme.typography.bodySmall,
                        color = ElekColors.InkSoft
                    )
                }
            }
            Icon(
                imageVector = Icons.Filled.KeyboardArrowRight,
                contentDescription = null,
                tint = ElekColors.InkFaint
            )
        }
    }
}
