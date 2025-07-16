package app.elek.elek.bottom_nav

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.api.ApiService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class QuestionsUiState(
    val votes: List<MyVote> = emptyList(),
    val isLoading: Boolean = false,
    val error: String? = null,
    val canLoadMore: Boolean = true
)

class QuestionsViewModel(private val apiService: ApiService) : ViewModel() {

    private val _uiState = MutableStateFlow(QuestionsUiState())
    val uiState: StateFlow<QuestionsUiState> = _uiState.asStateFlow()

    init {
        loadMoreVotes()
    }

    fun loadMoreVotes() {
        if (_uiState.value.isLoading || !_uiState.value.canLoadMore) return

        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true) }
            try {
                val before = _uiState.value.votes.lastOrNull()?.id
                val newVotes = apiService.getMyVotes(before)

                // Only mark as can't load more if we got less than the page size (10)
                val reachedEnd = newVotes.size < 10

                if (newVotes.isEmpty()) {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            canLoadMore = false
                        )
                    }
                    return@launch
                }

                _uiState.update {
                    it.copy(
                        isLoading = false,
                        votes = if (before == null) newVotes else it.votes + newVotes,
                        canLoadMore = !reachedEnd
                    )
                }
            } catch (e: Exception) {
                _uiState.update { it.copy(isLoading = false, error = e.message) }
            }
        }
    }

    fun onScrollToEnd() {
        loadMoreVotes()
    }
}
