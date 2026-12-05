package app.elek.elek.comments

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.common.parseIsoDate
import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.Comment
import app.elek.elek.data.Question
import app.elek.elek.ui.bubbles.BubbleHighlight
import app.elek.elek.ui.bubbles.BubbleItem
import java.util.Date
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

private const val PAGE_SIZE = 20
private const val NOT_VOTED = "NOT_VOTED"

/** Why the comments could not be shown. */
sealed interface CommentsLoadError {
    /** The user has to answer the question first. */
    object NotVoted : CommentsLoadError

    data class Failure(val message: String) : CommentsLoadError
}

data class CommentsUiState(
    val comments: List<Comment> = emptyList(),
    val question: Question? = null,
    val isLoading: Boolean = false,
    val canLoadMore: Boolean = true,
    val errorMessage: String? = null,
    val loadError: CommentsLoadError? = null,
    val newCommentText: String = "",
    val isSending: Boolean = false
) {
    val isNotVoted: Boolean get() = loadError == CommentsLoadError.NotVoted
}

class CommentsViewModel(
    private val api: ApiService,
    private val type: String,
    private val parent: String
) : ViewModel() {
    private val _state = MutableStateFlow(CommentsUiState())
    val state: StateFlow<CommentsUiState> = _state.asStateFlow()

    init {
        if (type == "question") loadQuestion() else loadComments()
    }

    fun onTextChange(text: String) = _state.update { it.copy(newCommentText = text) }

    fun loadQuestion() {
        _state.update { it.copy(loadError = null, errorMessage = null) }
        viewModelScope.launch {
            try {
                val question = api.getQuestion(parent)
                _state.update { it.copy(question = question, errorMessage = null) }
                loadComments()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (e.isNotVoted()) {
                    _state.update { it.copy(loadError = CommentsLoadError.NotVoted) }
                } else {
                    _state.update { it.copy(loadError = CommentsLoadError.Failure(e.displayMessage()), errorMessage = e.displayMessage()) }
                }
            }
        }
    }

    fun loadComments() {
        if (_state.value.isLoading) return
        val oldestId = _state.value.comments.minByOrNull { it.createdAt.toDate() }?.id
        _state.update { it.copy(isLoading = true, errorMessage = null) }
        viewModelScope.launch {
            try {
                val page = api.getComments(type, parent, oldestId)
                _state.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = null,
                        comments = it.comments + page,
                        canLoadMore = page.size == PAGE_SIZE
                    )
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (e.isNotVoted()) {
                    _state.update { it.copy(isLoading = false, loadError = CommentsLoadError.NotVoted) }
                } else {
                    _state.update { it.copy(isLoading = false, errorMessage = e.displayMessage()) }
                }
            }
        }
    }

    fun sendComment() {
        val current = _state.value
        if (current.newCommentText.isBlank() || current.isSending) return
        _state.update { it.copy(isSending = true, errorMessage = null) }
        viewModelScope.launch {
            try {
                val comment = api.createComment(type, parent, current.newCommentText)
                _state.update { it.copy(isSending = false, comments = listOf(comment) + it.comments, newCommentText = "") }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _state.update { it.copy(isSending = false, errorMessage = e.displayMessage()) }
            }
        }
    }

    /** Sends a like/dislike for [comment] and applies the returned counters. */
    fun react(comment: Comment, reaction: String) {
        viewModelScope.launch {
            try {
                val response = api.createReaction("comment", comment.id, reaction) ?: return@launch
                _state.update { state ->
                    state.copy(
                        comments = state.comments.map {
                            if (it.id == response.parent) it.copy(likes = response.likes, dislikes = response.dislikes) else it
                        }
                    )
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _state.update { it.copy(errorMessage = e.displayMessage()) }
            }
        }
    }

    /** The user answered the question from the vote sheet: show the question and its comments. */
    fun onVoted() {
        if (type == "question") loadQuestion() else loadComments()
    }
}

private fun String.toDate(): Date = parseIsoDate() ?: Date(0)

private fun Exception.isNotVoted() = this is ApiException && code == NOT_VOTED

private fun Exception.displayMessage() = message ?: toString()

/** Maps comments to bubble items; commenters of a question get the text of the choice they voted for. */
fun List<Comment>.toBubbleItems(type: String, question: Question?): List<BubbleItem> = map { comment ->
    val choiceText = if (type == "question") question?.choices?.firstOrNull { it.id == comment.choice }?.text else null
    BubbleItem(
        id = comment.id,
        authorId = comment.createdBy,
        profileImageUrl = comment.profileImage,
        displayName = comment.name,
        text = comment.text,
        createdAt = comment.createdAt.toDate(),
        highlight = choiceText?.let { BubbleHighlight.Choice(it) }
    )
}
