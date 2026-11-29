package app.elek.elek.profile

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.elek.elek.R
import app.elek.elek.data.BadgeInfo
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar

@Composable
fun BadgeDetailScreen(badge: String, nav: AppNavigator) {
    val info = remember(badge) { BadgeInfo.forBadge(badge) }
    Scaffold(topBar = { ElekTopBar(title = stringResource(R.string.profile_badge_detail_title), onBack = nav::back) }) { padding ->
        Column(
            modifier = Modifier.padding(padding).fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(20.dp)
        ) {
            Image(painterResource(info.image), contentDescription = null, modifier = Modifier.size(100.dp))
            Text(info.badge, style = MaterialTheme.typography.displaySmall)
            Text(info.type, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(info.description, style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center)
            Text(stringResource(R.string.profile_badge_how_to_get), style = MaterialTheme.typography.titleMedium)
            Text(info.howToGet, style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center)
        }
    }
}
