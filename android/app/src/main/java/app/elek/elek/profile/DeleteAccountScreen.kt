package app.elek.elek.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.PastelIconBadge
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

@Composable
fun DeleteAccountScreen(onLoggedOut: () -> Unit, nav: AppNavigator) {
    val viewModel = appViewModel { c -> DeleteAccountViewModel(c.api, c.userStore) }
    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold(
        containerColor = Color.Transparent,
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        topBar = { ElekTopBar(title = "", onBack = nav::back) }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState()),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            ElekScreenHeader(
                title = stringResource(R.string.account_delete_account),
                accent = ElekColors.Pink
            )
            Column(
                modifier = Modifier.fillMaxWidth().padding(horizontal = ElekSpacing.Lg),
                verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xl)
            ) {
                PastelCard(
                    modifier = Modifier.fillMaxWidth(),
                    tone = ElekColors.PinkMist,
                    padding = PaddingValues(ElekSpacing.Xl)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
                    ) {
                        PastelIconBadge(icon = Icons.Filled.Warning, tone = ElekColors.Pink)
                        Text(
                            text = stringResource(R.string.delete_account_delete_account_screen_title),
                            style = MaterialTheme.typography.headlineMedium,
                            color = ElekColors.Ink,
                            textAlign = TextAlign.Center
                        )
                        Text(
                            text = stringResource(R.string.delete_account_delete_warning),
                            style = MaterialTheme.typography.bodyMedium,
                            color = ElekColors.InkSoft,
                            textAlign = TextAlign.Center
                        )
                    }
                }
                state.errorMessage?.let {
                    Text(
                        text = it.ifBlank { stringResource(R.string.common_unknown_error) },
                        style = MaterialTheme.typography.bodyMedium,
                        color = ElekColors.Error,
                        textAlign = TextAlign.Center
                    )
                }
                if (state.isLoading) {
                    CircularProgressIndicator(color = ElekColors.PinkDeep, strokeWidth = 3.dp)
                } else {
                    RaisedButton(
                        title = stringResource(R.string.delete_account_delete_button),
                        backgroundColor = ElekColors.Pink,
                        onClick = { viewModel.setConfirmation(true) },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }
    }

    if (state.showConfirmation) {
        AlertDialog(
            onDismissRequest = { viewModel.setConfirmation(false) },
            containerColor = ElekColors.Surface,
            title = {
                Text(
                    text = stringResource(R.string.delete_account_confirm_title),
                    style = MaterialTheme.typography.headlineSmall,
                    color = ElekColors.Ink
                )
            },
            text = {
                Text(
                    text = stringResource(R.string.delete_account_confirm_message),
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkSoft
                )
            },
            confirmButton = {
                TextButton(onClick = { viewModel.deleteAccount(onLoggedOut) }) {
                    Text(text = stringResource(R.string.delete_account_confirm_delete), color = ElekColors.Error)
                }
            },
            dismissButton = {
                TextButton(onClick = { viewModel.setConfirmation(false) }) {
                    Text(text = stringResource(R.string.common_cancel), color = ElekColors.InkSoft)
                }
            }
        )
    }
}
