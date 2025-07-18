package app.elek.elek.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.api.ApiService
import app.elek.elek.user.domain.repository.UserRepository
import io.ktor.client.call.body
import io.ktor.client.request.get
import io.ktor.client.statement.bodyAsText
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable

@Serializable
data class User(
    val id: String,
    val isActive: Boolean,
    val name: String,
    val birthdate: String,
    val orientation: String,
    val categories: List<Category>,
    val registrationCompleted: Boolean,
    val setupCompleted: Boolean,
    val likes: Int,
    val dislikes: Int
)

@Serializable
data class Category(
    val id: String,
    val isActive: Boolean,
)

class HomeViewModel(
    private val userRepository: UserRepository,
    private val apiService: ApiService
) : ViewModel() {

    private val _uiState = MutableStateFlow<HomeUiState>(HomeUiState.Loading)
    val uiState = _uiState.asStateFlow()

    init {
        fetchUser()
        viewModelScope.launch {
            userRepository.onTokenRefreshed.collect {
                fetchUser()
            }
        }
    }

    fun onLogoutClicked() {
        viewModelScope.launch {
            userRepository.clearTokens()
            _uiState.value = HomeUiState.LoggedOut
        }
    }

    private fun fetchUser() {
        viewModelScope.launch {
            _uiState.value = HomeUiState.Loading
            try {
                val response = apiService.client.get("user/me")

                if (response.status.value in 200..299) {
                    val user = response.body<User>()
                    _uiState.value = HomeUiState.Success(user)
                } else {
                    _uiState.value = HomeUiState.Error(response.bodyAsText())
                }
            } catch (e: Exception) {
                _uiState.value = HomeUiState.Error(e.message ?: "Unknown error")
            }
        }
    }
}

sealed class HomeUiState {
    object Loading : HomeUiState()
    data class Success(val user: User) : HomeUiState()
    data class Error(val message: String) : HomeUiState()
    object LoggedOut : HomeUiState()
}
