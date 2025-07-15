package app.elek.elek.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.user.domain.repository.UserRepository
import io.ktor.client.HttpClient
import io.ktor.client.engine.cio.CIO
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.get
import io.ktor.client.statement.bodyAsText
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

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
    val lastQuestionId: String
)

class HomeViewModel(private val userRepository: UserRepository) : ViewModel() {

    private val _uiState = MutableStateFlow<HomeUiState>(HomeUiState.Loading)
    val uiState = _uiState.asStateFlow()

    private val client = HttpClient(CIO) {
        install(ContentNegotiation) {
            json(Json {
                ignoreUnknownKeys = true
            })
        }
    }

    init {
        fetchUser()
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
                val accessToken = userRepository.getAccessToken().first()
                val response = client.get("http://10.0.2.2:8080/user/me") {
                    headers.append("Authorization", "Bearer $accessToken")
                }
                if (response.status.value in 200..299) {
                    val user = Json.decodeFromString<User>(response.bodyAsText())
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
