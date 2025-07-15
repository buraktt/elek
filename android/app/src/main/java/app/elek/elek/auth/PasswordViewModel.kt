package app.elek.elek.auth

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import io.ktor.client.HttpClient
import io.ktor.client.engine.cio.CIO
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.contentType
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "auth")

@Serializable
data class LoginWithEmailRequest(val email: String, val password: String)

@Serializable
data class AuthResponse(val accessToken: String, val refreshToken: String)

class PasswordViewModel(private val dataStore: DataStore<Preferences>) : ViewModel() {

    private val _uiState = MutableStateFlow<PasswordUiState>(PasswordUiState.Idle)
    val uiState = _uiState.asStateFlow()

    private val client = HttpClient(CIO) {
        install(ContentNegotiation) {
            json(Json {
                ignoreUnknownKeys = true
            })
        }
    }

    fun onPasswordSubmit(email: String, password: String) {
        viewModelScope.launch {
            _uiState.value = PasswordUiState.Loading
            try {
                val response = client.post("http://localhost:8080/user/loginWithEmail") {
                    contentType(ContentType.Application.Json)
                    setBody(LoginWithEmailRequest(email, password))
                }
                if (response.status.value in 200..299) {
                    val authResponse = Json.decodeFromString<AuthResponse>(response.bodyAsText())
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
        dataStore.edit { preferences ->
            preferences[ACCESS_TOKEN] = authResponse.accessToken
            preferences[REFRESH_TOKEN] = authResponse.refreshToken
        }
    }

    companion object {
        private val ACCESS_TOKEN = stringPreferencesKey("access_token")
        private val REFRESH_TOKEN = stringPreferencesKey("refresh_token")
    }
}

sealed class PasswordUiState {
    object Idle : PasswordUiState()
    object Loading : PasswordUiState()
    object Success : PasswordUiState()
    data class Error(val message: String) : PasswordUiState()
}
