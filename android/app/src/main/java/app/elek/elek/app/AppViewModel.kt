package app.elek.elek.app

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.TokenStorage
import app.elek.elek.data.User
import app.elek.elek.data.UserStore
import app.elek.elek.notifications.NotificationManager
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

/** What the app shows at the root (iOS `ContentView` branches). */
sealed interface AppState {
    object Splash : AppState
    object ApiDown : AppState
    object LoggedOut : AppState

    /** Logged in; the user is loaded and [User.state] decides between onboarding steps and home. */
    data class LoggedIn(val user: User) : AppState

    /** Logged in but the user is not loaded yet. */
    object LoadingUser : AppState
}

class AppViewModel(
    private val api: ApiService,
    private val tokenStorage: TokenStorage,
    private val userStore: UserStore,
    private val notificationManager: NotificationManager
) : ViewModel() {
    private val _state = MutableStateFlow<AppState>(AppState.Splash)
    val state: StateFlow<AppState> = _state

    init {
        if (tokenStorage.hasRefreshToken()) {
            fetchUser()
        } else {
            _state.value = AppState.LoggedOut
        }
        viewModelScope.launch {
            api.sessionExpired.collect { onSessionEnded() }
        }
        viewModelScope.launch {
            userStore.user.collect { user ->
                val current = _state.value
                if (user != null && (current is AppState.LoggedIn || current is AppState.LoadingUser)) {
                    _state.value = AppState.LoggedIn(user)
                }
            }
        }
    }

    /** The login screen stored the tokens. */
    fun onLoginSuccess() {
        _state.value = AppState.LoadingUser
        fetchUser()
    }

    /** The user logged out or deleted the account (tokens are already cleared). */
    fun onLoggedOut() {
        userStore.setUser(null)
        _state.value = AppState.LoggedOut
    }

    fun retry() {
        _state.value = AppState.Splash
        fetchUser()
    }

    private fun onSessionEnded() {
        viewModelScope.launch {
            userStore.clearLocalSession()
            _state.value = AppState.LoggedOut
        }
    }

    private fun fetchUser() {
        viewModelScope.launch {
            try {
                val user = api.fetchUser()
                userStore.setUser(user)
                _state.value = AppState.LoggedIn(user)
                // The permission prompt comes from ElekApp (NotificationPermissionEffect); when it is already granted, register now.
                if (notificationManager.hasPermission()) notificationManager.refreshToken()
            } catch (e: CancellationException) {
                throw e
            } catch (e: ApiException) {
                if (e.isUnauthorized) {
                    userStore.clearLocalSession()
                    _state.value = AppState.LoggedOut
                } else {
                    _state.value = AppState.ApiDown
                }
            } catch (e: Exception) {
                _state.value = AppState.ApiDown
            }
        }
    }
}
