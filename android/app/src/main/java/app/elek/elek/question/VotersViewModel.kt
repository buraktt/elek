package app.elek.elek.question

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiService
import app.elek.elek.data.Voter
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class VotersUiState(
    val voters: List<Voter> = emptyList(),
    val isLoading: Boolean = true,
    val errorMessage: String? = null
)

/** The people who picked one choice of a question. */
class VotersViewModel(private val api: ApiService, private val choiceId: String) : ViewModel() {
    private val _state = MutableStateFlow(VotersUiState())
    val state: StateFlow<VotersUiState> = _state

    init {
        load()
    }

    fun load() {
        _state.update { VotersUiState() }
        viewModelScope.launch {
            apiCall { api.getVoters(choiceId) }
                .onSuccess { voters -> _state.update { it.copy(isLoading = false, voters = voters) } }
                .onFailure { error -> _state.update { it.copy(isLoading = false, errorMessage = error.message.orEmpty()) } }
        }
    }
}
