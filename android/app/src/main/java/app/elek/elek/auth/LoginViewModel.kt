package app.elek.elek.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.R
import app.elek.elek.data.ApiService
import app.elek.elek.data.AuthTokens
import app.elek.elek.data.TokenStorage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class LoginUiState(
    val email: String = "",
    val errorMessage: UiMessage? = null,
    val isLoading: Boolean = false,
    val showPasswordSheet: Boolean = false,
    val password: String = "",
    val passwordError: UiMessage? = null,
    val isPasswordLoading: Boolean = false
)

/** Email register -> password -> tokens, and Google sign-in (iOS `LoginScreen` + `PasswordModal`). */
class LoginViewModel(
    private val api: ApiService,
    private val tokenStorage: TokenStorage,
    private val googleClientId: String
) : ViewModel() {
    private val _state = MutableStateFlow(LoginUiState())
    val state: StateFlow<LoginUiState> = _state.asStateFlow()

    private val _loggedIn = Channel<Unit>(Channel.BUFFERED)

    /** Emits once after tokens were stored. */
    val loggedIn = _loggedIn.receiveAsFlow()

    fun onEmailChange(email: String) = _state.update { it.copy(email = email) }

    fun onPasswordChange(password: String) = _state.update { it.copy(password = password) }

    fun dismissPasswordSheet() = _state.update { it.copy(showPasswordSheet = false, password = "", passwordError = null) }

    fun submitEmail() {
        val email = _state.value.email.trim()
        if (email.isEmpty()) {
            _state.update { it.copy(errorMessage = UiMessage.Res(R.string.main_login_empty_email_error)) }
            return
        }
        _state.update { it.copy(isLoading = true, errorMessage = null) }
        viewModelScope.launch {
            try {
                api.registerWithEmail(email)
                _state.update { it.copy(isLoading = false, showPasswordSheet = true, errorMessage = null) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _state.update { it.copy(isLoading = false, errorMessage = errorOf(e)) }
            }
        }
    }

    fun submitPassword() {
        val current = _state.value
        if (current.isPasswordLoading) return
        _state.update { it.copy(isPasswordLoading = true, passwordError = null) }
        viewModelScope.launch {
            try {
                completeLogin(api.loginWithEmail(current.email.trim(), current.password))
                _state.update { it.copy(isPasswordLoading = false, showPasswordSheet = false, password = "") }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _state.update { it.copy(isPasswordLoading = false, passwordError = errorOf(e)) }
            }
        }
    }

    /** [tokenProvider] shows the Google chooser for the given client id; it returns null when the user cancelled. */
    fun signInWithGoogle(tokenProvider: suspend (clientId: String) -> String?) {
        if (googleClientId.isBlank()) {
            _state.update { it.copy(errorMessage = UiMessage.Res(R.string.main_login_google_not_configured)) }
            return
        }
        _state.update { it.copy(isLoading = true, errorMessage = null) }
        viewModelScope.launch {
            try {
                val idToken = tokenProvider(googleClientId)
                if (idToken == null) {
                    _state.update { it.copy(isLoading = false) }
                } else {
                    completeLogin(api.loginWithGoogle(idToken))
                    _state.update { it.copy(isLoading = false) }
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _state.update { it.copy(isLoading = false, errorMessage = errorOf(e, R.string.main_login_google_failed)) }
            }
        }
    }

    private fun completeLogin(tokens: AuthTokens) {
        tokenStorage.storeTokens(tokens.accessToken, tokens.refreshToken)
        _loggedIn.trySend(Unit)
    }

    private fun errorOf(e: Exception, fallback: Int = R.string.common_unknown_error): UiMessage = e.message?.takeIf { it.isNotBlank() }?.let { UiMessage.Text(it) } ?: UiMessage.Res(fallback)
}
