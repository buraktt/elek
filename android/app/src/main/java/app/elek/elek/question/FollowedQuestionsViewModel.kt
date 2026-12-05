package app.elek.elek.question

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiService
import app.elek.elek.data.FollowedQuestion
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class FollowedQuestionsUiState(
    val questions: List<FollowedQuestion> = emptyList(),
    val isRefreshing: Boolean = false
)

/** The questions the user follows. Unfollowing removes the row once the server confirmed it. */
class FollowedQuestionsViewModel(private val api: ApiService) : ViewModel() {
    private val _state = MutableStateFlow(FollowedQuestionsUiState())
    val state: StateFlow<FollowedQuestionsUiState> = _state

    private var isLoading = false
    private var canLoadMore = true

    fun loadIfEmpty() {
        if (_state.value.questions.isEmpty()) fetch(null)
    }

    fun loadMore() {
        _state.value.questions.lastOrNull()?.let { fetch(it.id) }
    }

    /** Pull to refresh: replaces the list with the newest page. */
    fun refresh() {
        if (isLoading) return
        isLoading = true
        _state.update { it.copy(isRefreshing = true) }
        viewModelScope.launch {
            apiCall { api.getFollowedQuestions() }.onSuccess { questions ->
                canLoadMore = true
                _state.update { it.copy(questions = questions) }
            }
            isLoading = false
            _state.update { it.copy(isRefreshing = false) }
        }
    }

    fun unfollow(questionId: String) {
        viewModelScope.launch {
            apiCall { api.unfollow("question", questionId) }.onSuccess {
                _state.update { state -> state.copy(questions = state.questions.filterNot { it.questionId == questionId }) }
            }
        }
    }

    private fun fetch(before: String?) {
        if (isLoading || !canLoadMore) return
        isLoading = true
        viewModelScope.launch {
            apiCall { api.getFollowedQuestions(before = before) }.onSuccess { questions ->
                if (questions.isEmpty()) {
                    canLoadMore = false
                } else {
                    _state.update { it.copy(questions = if (before == null) questions else it.questions + questions) }
                }
            }
            isLoading = false
        }
    }
}
