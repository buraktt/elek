package app.elek.elek.profile

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.elek.elek.R
import app.elek.elek.data.BadgeInfo
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.PastelPill
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

@Composable
fun BadgeDetailScreen(badge: String, nav: AppNavigator) {
    val info = remember(badge) { BadgeInfo.forBadge(badge) }
    Scaffold(
        containerColor = Color.Transparent,
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        topBar = { ElekTopBar(title = "", onBack = nav::back) }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
        ) {
            ElekScreenHeader(
                title = stringResource(R.string.profile_badge_detail_title),
                accent = ElekColors.Lemon
            )
            PastelCard(modifier = Modifier.fillMaxWidth(), tone = ElekColors.LemonMist) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
                ) {
                    BadgeArtwork(info)
                    Text(
                        text = info.badge,
                        style = MaterialTheme.typography.displaySmall,
                        color = ElekColors.Ink,
                        textAlign = TextAlign.Center
                    )
                    PastelPill(text = info.type, tone = ElekColors.LilacMist)
                    Text(
                        text = info.description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = ElekColors.InkSoft,
                        textAlign = TextAlign.Center
                    )
                }
            }
            PastelCard(modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = stringResource(R.string.profile_badge_how_to_get),
                    style = MaterialTheme.typography.titleLarge,
                    color = ElekColors.Ink
                )
                Text(
                    text = info.howToGet,
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkSoft
                )
            }
        }
    }
}

/** The badge artwork on a white circle so it reads on the tinted card. */
@Composable
private fun BadgeArtwork(info: BadgeInfo) {
    Box(
        modifier = Modifier.size(112.dp).clip(CircleShape).background(ElekColors.Surface),
        contentAlignment = Alignment.Center
    ) {
        Image(painter = painterResource(info.image), contentDescription = null, modifier = Modifier.size(72.dp))
    }
}
