package app.elek.elek.question

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiService
import app.elek.elek.data.NavigationState
import app.elek.elek.data.Question
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class QuestionUiState(
    val question: Question? = null,
    /** Server error of the last load; the screen shows it as an overlay. */
    val loadError: String? = null,
    /** The user has not answered the requested question (API code `NOT_VOTED`). */
    val isNotVoted: Boolean = false,
    /** Question the user may answer to unlock it; null when the last question was requested. */
    val notVotedQuestionId: String? = null,
    /** One-shot error of a reaction or follow request. */
    val actionError: String? = null
) {
    val hasLoadError: Boolean get() = isNotVoted || loadError != null
}

/**
 * State of [QuestionScreen]. In the tab ([embeddedInTab]) the question comes from
 * `navigationState.votedQuestionId`, the question last shown or the last answered question.
 */
class QuestionViewModel(
    private val api: ApiService,
    private val navigationState: NavigationState,
    private val embeddedInTab: Boolean
) : ViewModel() {
    private val _state = MutableStateFlow(QuestionUiState())
    val state: StateFlow<QuestionUiState> = _state

    private var requestedId: String? = null
    private var displayedId: String? = null
    private var loadJob: Job? = null

    init {
        if (embeddedInTab) {
            viewModelScope.launch {
                navigationState.votedQuestionId.collect { if (it != null) load() }
            }
        }
    }

    /** The screen appeared or its `questionId` argument changed. */
    fun onAppear(questionId: String?) {
        requestedId = questionId
        load()
    }

    /** Priority as on iOS: id chosen after voting, then the argument, then the question shown before. */
    fun load() {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            _state.update { it.copy(loadError = null, isNotVoted = false, notVotedQuestionId = null) }
            val votedId = if (embeddedInTab) navigationState.votedQuestionId.value else null
            val id = votedId ?: requestedId ?: displayedId
            val result = apiCall { if (id != null) api.getQuestion(id) else api.getLastQuestion() }
            result.onSuccess { question ->
                displayedId = question.id
                _state.update { it.copy(question = question) }
                if (id != null && votedId == id) navigationState.setVotedQuestionId(null)
            }.onFailure { error ->
                val notVoted = error.apiCode() == CODE_NOT_VOTED
                _state.update {
                    it.copy(
                        loadError = if (notVoted) null else error.message.orEmpty(),
                        isNotVoted = notVoted,
                        notVotedQuestionId = if (notVoted) id else null
                    )
                }
            }
        }
    }

    fun toggleFollow() {
        val question = _state.value.question ?: return
        viewModelScope.launch {
            val following = question.isFollowing ?: false
            val result = apiCall {
                if (following) api.unfollow("question", question.id) else api.follow("question", question.id)
            }
            result.onSuccess { update { it.copy(isFollowing = !following) } }
                .onFailure { reportError(it) }
        }
    }

    fun like() = react("like")

    fun dislike() = react("dislike")

    fun consumeActionError() {
        _state.update { it.copy(actionError = null) }
    }

    private fun react(reaction: String) {
        val question = _state.value.question ?: return
        viewModelScope.launch {
            apiCall { api.createReaction("question", question.id, reaction) }
                .onSuccess { response ->
                    if (response != null) update { it.copy(likes = response.likes, dislikes = response.dislikes, reaction = reaction) }
                }
                .onFailure { reportError(it) }
        }
    }

    private fun update(transform: (Question) -> Question) {
        _state.update { state -> state.copy(question = state.question?.let(transform)) }
    }

    private fun reportError(error: Throwable) {
        _state.update { it.copy(actionError = error.message.orEmpty()) }
    }
}
