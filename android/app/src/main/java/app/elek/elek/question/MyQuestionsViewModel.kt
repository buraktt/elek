package app.elek.elek.question

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiService
import app.elek.elek.data.Vote
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class MyQuestionsUiState(
    val votes: List<Vote> = emptyList(),
    val isRefreshing: Boolean = false
)

/** The questions the user answered, newest first, paged with the `before` cursor. */
class MyQuestionsViewModel(private val api: ApiService) : ViewModel() {
    private val _state = MutableStateFlow(MyQuestionsUiState())
    val state: StateFlow<MyQuestionsUiState> = _state

    private var isLoading = false
    private var canLoadMore = true

    /** First load when the sheet opens; later openings keep the list. */
    fun loadIfEmpty() {
        if (_state.value.votes.isEmpty()) fetch(null)
    }

    fun loadMore() {
        _state.value.votes.lastOrNull()?.let { fetch(it.id) }
    }

    /** Pull to refresh: fetches the newest page and puts the votes that are not listed yet on top. */
    fun refresh() {
        if (isLoading) return
        isLoading = true
        _state.update { it.copy(isRefreshing = true) }
        viewModelScope.launch {
            apiCall { api.getMyVotes() }.onSuccess { newest ->
                _state.update { state ->
                    val known = state.votes.mapTo(HashSet()) { it.id }
                    state.copy(votes = newest.filter { it.id !in known } + state.votes)
                }
            }
            isLoading = false
            _state.update { it.copy(isRefreshing = false) }
        }
    }

    private fun fetch(before: String?) {
        if (isLoading || !canLoadMore) return
        isLoading = true
        viewModelScope.launch {
            apiCall { api.getMyVotes(before = before) }.onSuccess { votes ->
                if (votes.isEmpty()) {
                    canLoadMore = false
                } else {
                    _state.update { it.copy(votes = if (before == null) votes else it.votes + votes) }
                }
            }
            isLoading = false
        }
    }
}
