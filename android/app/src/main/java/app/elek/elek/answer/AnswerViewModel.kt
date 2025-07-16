package app.elek.elek.answer

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.api.ApiService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

sealed class AnswerUiState {
    object Loading : AnswerUiState()
    data class Success(val question: Question) : AnswerUiState()
    data class Error(val message: String) : AnswerUiState()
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

    fun onSubmit() {
        // TODO: Handle submit with selectedChoice
        selectedChoice?.let { choice ->
            // Handle submission with the choice
        }
    }

    fun onSkip() {
        getNextQuestion()
    }
}
