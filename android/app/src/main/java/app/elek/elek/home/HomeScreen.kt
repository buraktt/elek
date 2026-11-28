package app.elek.elek.home

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue

@Composable
fun HomeScreen(viewModel: HomeViewModel, onLogout: () -> Unit, onAnswer: () -> Unit) {
    val uiState by viewModel.uiState.collectAsState()

    when (val state = uiState) {
        is HomeUiState.Loading -> {
            Text("Loading...")
        }

        is HomeUiState.Success -> {
            Column {
                Text("Welcome, ${state.user.name}!")
                Button(onClick = { viewModel.onLogoutClicked() }) {
                    Text("Logout")
                }
                Button(onClick = onAnswer) {
                    Text("Answer")
                }
            }
        }

        is HomeUiState.Error -> {
            Text(state.message)
        }

        is HomeUiState.LoggedOut -> {
            LaunchedEffect(Unit) {
                onLogout()
            }
        }
    }
}
