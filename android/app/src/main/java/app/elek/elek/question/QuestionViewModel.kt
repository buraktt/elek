package app.elek.elek.question

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.api.ApiService
import app.elek.elek.api.dto.CreateReactionRequest
import app.elek.elek.answer.Question
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

sealed class QuestionUiState {
    object Loading : QuestionUiState()
    data class Success(val question: Question) : QuestionUiState()
    data class Error(val message: String) : QuestionUiState()
}

class QuestionViewModel(
    private val apiService: ApiService
) : ViewModel() {
    private val _uiState = MutableStateFlow<QuestionUiState>(QuestionUiState.Loading)
    val uiState: StateFlow<QuestionUiState> = _uiState

    fun loadQuestion(questionId: String) {
        viewModelScope.launch {
            _uiState.value = QuestionUiState.Loading
            try {
                val question = apiService.getQuestion(questionId)
                _uiState.value = QuestionUiState.Success(question)
            } catch (e: Exception) {
                _uiState.value = QuestionUiState.Error("Failed to load question: ${e.message}")
            }
        }
    }

    fun createReaction(questionId: String, reaction: String) {
        viewModelScope.launch {
            try {
                val currentState = _uiState.value
                if (currentState is QuestionUiState.Success) {
                    val request = CreateReactionRequest(
                        type = "question",
                        parent = questionId,
                        reaction = reaction
                    )
                    val updatedQuestion = apiService.createReaction(request)
                    if (updatedQuestion != null) {
                        _uiState.value = QuestionUiState.Success(updatedQuestion)
                    } else {
                        // if response is null, update question manually
                        val currentQuestion = currentState.question
                        val newReaction = if (currentQuestion.reaction == reaction) null else reaction

                        val newLikes = when {
                            newReaction == "like" && currentQuestion.reaction != "like" -> (currentQuestion.likes ?: 0) + 1
                            newReaction != "like" && currentQuestion.reaction == "like" -> (currentQuestion.likes ?: 0) - 1
                            else -> currentQuestion.likes ?: 0
                        }
                        val newDislikes = when {
                            newReaction == "dislike" && currentQuestion.reaction != "dislike" -> (currentQuestion.dislikes ?: 0) + 1
                            newReaction != "dislike" && currentQuestion.reaction == "dislike" -> (currentQuestion.dislikes ?: 0) - 1
                            else -> currentQuestion.dislikes ?: 0
                        }

                        val questionWithNewReaction = currentQuestion.copy(
                            reaction = newReaction,
                            likes = newLikes,
                            dislikes = newDislikes
                        )
                        _uiState.value = QuestionUiState.Success(questionWithNewReaction)
                    }
                }
            } catch (e: Exception) {
                // Optionally handle the error, e.g., show a toast
            }
        }
    }
}
