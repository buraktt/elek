package app.elek.elek.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar

@Composable
fun DeleteAccountScreen(onLoggedOut: () -> Unit, nav: AppNavigator) {
    val viewModel = appViewModel { c -> DeleteAccountViewModel(c.api, c.userStore) }
    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold(topBar = { ElekTopBar(title = stringResource(R.string.profile_account_delete_account), onBack = nav::back) }) { padding ->
        Column(
            modifier = Modifier.padding(padding).fillMaxSize().padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(20.dp, Alignment.CenterVertically)
        ) {
            Text(
                text = stringResource(R.string.profile_delete_title),
                style = MaterialTheme.typography.headlineLarge,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center
            )
            Text(stringResource(R.string.profile_delete_warning), textAlign = TextAlign.Center, modifier = Modifier.padding(16.dp))
            state.errorMessage?.let {
                Text(it.ifBlank { stringResource(R.string.common_unknown_error) }, color = MaterialTheme.colorScheme.error)
            }
            if (state.isLoading) {
                CircularProgressIndicator()
            } else {
                Button(
                    onClick = { viewModel.setConfirmation(true) },
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)
                ) { Text(stringResource(R.string.profile_delete_button)) }
            }
        }
    }

    if (state.showConfirmation) {
        AlertDialog(
            onDismissRequest = { viewModel.setConfirmation(false) },
            title = { Text(stringResource(R.string.profile_delete_confirm_title)) },
            text = { Text(stringResource(R.string.profile_delete_confirm_message)) },
            confirmButton = {
                TextButton(onClick = { viewModel.deleteAccount(onLoggedOut) }) {
                    Text(stringResource(R.string.profile_delete_confirm), color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = { TextButton(onClick = { viewModel.setConfirmation(false) }) { Text(stringResource(R.string.common_cancel)) } }
        )
    }
}
