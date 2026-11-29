package app.elek.elek.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiService
import app.elek.elek.data.UserStore
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class DeleteAccountUiState(
    val showConfirmation: Boolean = false,
    val isLoading: Boolean = false,
    val errorMessage: String? = null
)

class DeleteAccountViewModel(private val api: ApiService, private val userStore: UserStore) : ViewModel() {
    private val _state = MutableStateFlow(DeleteAccountUiState())
    val state: StateFlow<DeleteAccountUiState> = _state

    fun setConfirmation(show: Boolean) {
        _state.update { it.copy(showConfirmation = show) }
    }

    fun deleteAccount(onLoggedOut: () -> Unit) {
        _state.update { it.copy(showConfirmation = false, isLoading = true, errorMessage = null) }
        viewModelScope.launch {
            runCatchingApi { api.deleteAccount() }
                .onSuccess {
                    userStore.clearLocalSession()
                    _state.update { it.copy(isLoading = false) }
                    onLoggedOut()
                }
                .onFailure { error -> _state.update { it.copy(isLoading = false, errorMessage = error.message ?: "") } }
        }
    }
}
