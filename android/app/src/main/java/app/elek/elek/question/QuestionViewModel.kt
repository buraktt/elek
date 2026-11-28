package app.elek.elek.question

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.answer.Question
import app.elek.elek.api.ApiService
import app.elek.elek.api.dto.CreateReactionRequest
import app.elek.elek.api.dto.ReactionResponse
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

sealed class QuestionUiState {
    object Loading : QuestionUiState()
    data class Success(val question: Question) : QuestionUiState()
    data class Error(val message: String) : QuestionUiState()
}

class QuestionViewModel(private val apiService: ApiService) : ViewModel() {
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
            println("createReaction called with questionId: $questionId, reaction: $reaction")
            try {
                val currentState = _uiState.value
                println("Current state: $currentState")
                if (currentState is QuestionUiState.Success) {
                    val request = CreateReactionRequest(
                        type = "question",
                        parent = questionId,
                        reaction = reaction
                    )
                    println("Creating reaction: $request")
                    val response = apiService.createReaction(request)
                    println("Raw API response: $response")

                    // Keep the current question data and only update reaction-related fields
                    val currentQuestion = currentState.question
                    val questionWithNewReaction = currentQuestion.copy(
                        reaction =
                            response?.reaction
                                ?: if (currentQuestion.reaction == reaction) null else reaction,
                        likes = response?.likes ?: currentQuestion.likes,
                        dislikes = response?.dislikes ?: currentQuestion.dislikes
                    )
                    println("Updated question with new reaction: $questionWithNewReaction")
                    _uiState.value = QuestionUiState.Success(questionWithNewReaction)
                } else {
                    println("Cannot create reaction: current state is not Success")
                }
            } catch (e: Exception) {
                println("Error creating reaction: ${e.message}")
                e.printStackTrace()
            }
        }
    }
}
