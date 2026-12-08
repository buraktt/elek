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
    val errorMessage: UiMessage? = null,
    val isLoading: Boolean = false
)

/** Google sign-in (iOS `LoginScreen`); Sign in with Apple is iOS-only and there is no email login. */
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
