package app.elek.elek.question

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.BadgeErrorData
import app.elek.elek.data.Question
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class VoteUiState(
    val question: Question? = null,
    val selectedChoiceId: String? = null,
    val isLoading: Boolean = true,
    val isSubmitting: Boolean = false,
    val errorMessage: String? = null,
    val badgeError: BadgeErrorData? = null
)

/** State of the vote sheet: loads a specific question for voting or the next unanswered one. */
class VoteViewModel(private val api: ApiService) : ViewModel() {
    private val _state = MutableStateFlow(VoteUiState())
    val state: StateFlow<VoteUiState> = _state

    private var loadJob: Job? = null

    /** Loads [questionId] for voting, or the next question when it is null. */
    fun start(questionId: String?) {
        load { if (questionId != null) api.getQuestionForVote(questionId) else api.getNextQuestion() }
    }

    fun skip() {
        load { api.getNextQuestion() }
    }

    fun select(choiceId: String) {
        _state.update { it.copy(selectedChoiceId = choiceId) }
    }

    /** Forgets the question when the sheet closes so the next opening starts clean. */
    fun reset() {
        loadJob?.cancel()
        _state.value = VoteUiState()
    }

    fun submit(onVoted: (String) -> Unit) {
        val current = _state.value
        val question = current.question ?: return
        val choiceId = current.selectedChoiceId ?: return
        if (current.isSubmitting) return
        _state.update { it.copy(isSubmitting = true) }
        viewModelScope.launch {
            apiCall { api.saveVote(question.id, choiceId) }
                .onSuccess {
                    _state.update { it.copy(isSubmitting = false) }
                    onVoted(question.id)
                }
                .onFailure { error ->
                    _state.update { it.copy(isSubmitting = false, errorMessage = error.message.orEmpty()) }
                }
        }
    }

    private fun load(request: suspend () -> Question) {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            _state.update { it.copy(isLoading = true, errorMessage = null, badgeError = null, selectedChoiceId = null) }
            apiCall(request)
                .onSuccess { question -> _state.update { it.copy(isLoading = false, question = question) } }
                .onFailure { error ->
                    val isBadgeError = error.apiCode() == CODE_BADGE_NOT_SATISFIED
                    _state.update {
                        it.copy(
                            isLoading = false,
                            badgeError = if (isBadgeError) (error as ApiException).data ?: BadgeErrorData() else null,
                            errorMessage = if (isBadgeError) null else error.message.orEmpty()
                        )
                    }
                }
        }
    }
}
