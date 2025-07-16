package app.elek.elek.user.update_info

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.api.ApiService
import app.elek.elek.user.domain.repository.UserRepository
import app.elek.elek.user.dto.UpdateUserInfoBody
import io.ktor.client.call.body
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

class UpdateInfoViewModel(
    private val userRepository: UserRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow<UpdateInfoUiState>(UpdateInfoUiState.Idle)
    val uiState = _uiState.asStateFlow()

    fun updateUserInfo(name: String, birthdate: String, orientation: String) {
        viewModelScope.launch {
            _uiState.value = UpdateInfoUiState.Loading
            try {
                val accessToken = userRepository.getAccessToken().first()
                val apiService = ApiService(accessToken)
                val body = UpdateUserInfoBody(name, birthdate, orientation)
                val jsonBody = Json.encodeToString(body)
                val response = apiService.client.post("user/updateInfo") {
                    contentType(ContentType.Application.Json)
                    setBody(jsonBody)
                }

                if (response.status.value in 200..299) {
                    _uiState.value = UpdateInfoUiState.Success
                } else {
                    _uiState.value = UpdateInfoUiState.Error(response.bodyAsText())
                }
            } catch (e: Exception) {
                _uiState.value = UpdateInfoUiState.Error(e.message ?: "Unknown error")
            }
        }
    }
}

sealed class UpdateInfoUiState {
    object Idle : UpdateInfoUiState()
    object Loading : UpdateInfoUiState()
    object Success : UpdateInfoUiState()
    data class Error(val message: String) : UpdateInfoUiState()
}
