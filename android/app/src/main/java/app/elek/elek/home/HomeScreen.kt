package app.elek.elek.home

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue

@Composable
fun HomeScreen(viewModel: HomeViewModel) {
    val uiState by viewModel.uiState.collectAsState()

    when (val state = uiState) {
        is HomeUiState.Loading -> {
            Text("Loading...")
        }
        is HomeUiState.Success -> {
            Text("Welcome, ${state.user.name}!")
        }
        is HomeUiState.Error -> {
            Text(state.message)
        }
    }
}
