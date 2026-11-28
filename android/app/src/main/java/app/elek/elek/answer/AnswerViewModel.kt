package app.elek.elek.answer

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.api.ApiService
import app.elek.elek.api.dto.SaveVoteRequest
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

sealed class AnswerUiState {
    object Loading : AnswerUiState()
    data class Success(val question: Question) : AnswerUiState()
    data class Error(val message: String) : AnswerUiState()
    data class Submitted(val questionId: String) : AnswerUiState()
}

class AnswerViewModel(private val apiService: ApiService) : ViewModel() {

    private val _uiState = MutableStateFlow<AnswerUiState>(AnswerUiState.Loading)
    val uiState: StateFlow<AnswerUiState> = _uiState

    // Track the selected choice
    private var selectedChoice: Choice? = null

    init {
        getNextQuestion()
    }

    fun getNextQuestion() {
        viewModelScope.launch {
            _uiState.value = AnswerUiState.Loading
            try {
                val question = apiService.getNextQuestion()
                android.util.Log.d("AnswerViewModel", "Fetched question: $question")
                currentQuestion = question
                selectedChoice = null
                _uiState.value = AnswerUiState.Success(question)
            } catch (e: Exception) {
                android.util.Log.e("AnswerViewModel", "Error fetching question", e)
                _uiState.value = AnswerUiState.Error("Failed to load question")
            }
        }
    }

    fun onChoiceSelected(choice: Choice) {
        selectedChoice = choice
        android.util.Log.d("AnswerViewModel", "Selected choice: $choice")
    }

    // Track the current question
    private var currentQuestion: Question? = null

    fun onSubmit() {
        viewModelScope.launch {
            val question = currentQuestion
            val choice = selectedChoice
            if (question != null) {
                try {
                    apiService.saveVote(
                        SaveVoteRequest(
                            questionId = question.id,
                            categoryId = question.category,
                            choiceId = choice?.id
                        )
                    )
                    // After successful submission, emit success event with the question ID
                    _uiState.value = AnswerUiState.Submitted(question.id)
                } catch (e: Exception) {
                    android.util.Log.e("AnswerViewModel", "Error submitting vote", e)
                    _uiState.value = AnswerUiState.Error("Failed to submit vote")
                }
            }
        }
    }

    fun onSkip() {
        viewModelScope.launch {
            val question = currentQuestion
            if (question != null) {
                try {
                    apiService.saveVote(
                        SaveVoteRequest(
                            questionId = question.id,
                            categoryId = question.category,
                            choiceId = null
                        )
                    )
                    getNextQuestion()
                } catch (e: Exception) {
                    android.util.Log.e("AnswerViewModel", "Error skipping question", e)
                    _uiState.value = AnswerUiState.Error("Failed to skip question")
                }
            }
        }
    }
}
