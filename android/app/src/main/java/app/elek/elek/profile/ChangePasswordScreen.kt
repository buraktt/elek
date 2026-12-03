package app.elek.elek.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import app.elek.elek.R
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.PastelIconBadge
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

/** iOS only shows the screen title here; the app signs in with Google, so there is no password form. */
@Composable
fun ChangePasswordScreen(nav: AppNavigator) {
    Scaffold(
        containerColor = Color.Transparent,
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        topBar = { ElekTopBar(title = "", onBack = nav::back) }
    ) { padding ->
        Column(
            modifier = Modifier.padding(padding).fillMaxSize(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            ElekScreenHeader(
                title = stringResource(R.string.profile_account_change_password),
                accent = ElekColors.Lilac
            )
            PastelCard(
                modifier = Modifier.fillMaxWidth().padding(horizontal = ElekSpacing.Lg),
                tone = ElekColors.SurfaceMuted
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
                ) {
                    PastelIconBadge(icon = Icons.Filled.Lock, tone = ElekColors.Lilac)
                    Text(
                        text = stringResource(R.string.profile_change_password_title),
                        style = MaterialTheme.typography.titleMedium,
                        color = ElekColors.Ink,
                        textAlign = TextAlign.Center
                    )
                }
            }
        }
    }
}
