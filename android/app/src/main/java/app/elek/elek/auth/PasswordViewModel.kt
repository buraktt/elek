package app.elek.elek.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.api.ApiService
import app.elek.elek.user.domain.repository.UserRepository
import io.ktor.client.call.body
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class LoginWithEmailRequest(val email: String, val password: String)

@Serializable
data class AuthResponse(val accessToken: String, val refreshToken: String)

class PasswordViewModel(
    private val userRepository: UserRepository,
    private val apiService: ApiService = ApiService()
) : ViewModel() {

    private val _uiState = MutableStateFlow<PasswordUiState>(PasswordUiState.Idle)
    val uiState = _uiState.asStateFlow()

    fun onPasswordSubmit(email: String, password: String) {
        viewModelScope.launch {
            _uiState.value = PasswordUiState.Loading
            try {
                val response = apiService.client.post("user/loginWithEmail") {
                    contentType(ContentType.Application.Json)
                    setBody(LoginWithEmailRequest(email, password))
                }
                if (response.status.value in 200..299) {
                    val authResponse = response.body<AuthResponse>()
                    saveTokens(authResponse)
                    _uiState.value = PasswordUiState.Success
                } else {
                    _uiState.value = PasswordUiState.Error(response.bodyAsText())
                }
            } catch (e: Exception) {
                _uiState.value = PasswordUiState.Error(e.message ?: "Unknown error")
            }
        }
    }

    private suspend fun saveTokens(authResponse: AuthResponse) {
        userRepository.saveTokens(authResponse)
    }
}

sealed class PasswordUiState {
    object Idle : PasswordUiState()
    object Loading : PasswordUiState()
    object Success : PasswordUiState()
    data class Error(val message: String) : PasswordUiState()
}
