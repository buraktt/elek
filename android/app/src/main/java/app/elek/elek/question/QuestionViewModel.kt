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
                val request = CreateReactionRequest(
                    type = "question",
                    parent = questionId,
                    reaction = reaction
                )
                val updatedQuestion = apiService.createReaction(request)
                if (updatedQuestion != null) {
                    _uiState.value = QuestionUiState.Success(updatedQuestion)
                }
            } catch (e: Exception) {
                // Optionally handle the error, e.g., show a toast
            }
        }
    }
}
