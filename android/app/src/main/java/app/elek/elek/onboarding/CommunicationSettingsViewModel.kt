package app.elek.elek.onboarding

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.R
import app.elek.elek.auth.UiMessage
import app.elek.elek.data.ApiService
import app.elek.elek.data.UserStore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class NotificationToggle { Publish, Follow, Reply }

data class CommunicationUiState(
    val chatThreshold: Int = 50,
    val notifyOnPublish: Boolean = true,
    val notifyOnFollow: Boolean = true,
    val notifyOnReply: Boolean = true,
    val isSaving: Boolean = false,
    val errorMessage: UiMessage? = null,
    /** True when notifications are not allowed; the screen offers a shortcut to the system settings. */
    val permissionDenied: Boolean = false
) {
    val anyNotificationOn: Boolean get() = notifyOnPublish || notifyOnFollow || notifyOnReply
}

/** Chat threshold and notification preferences (iOS `CommunicationSettingsScreen`). */
class CommunicationSettingsViewModel(
    private val api: ApiService,
    private val userStore: UserStore,
    private val isOnboarding: Boolean
) : ViewModel() {
    private val _state = MutableStateFlow(CommunicationUiState())
    val state: StateFlow<CommunicationUiState> = _state.asStateFlow()

    private val _saved = Channel<Unit>(Channel.BUFFERED)

    /** Emits after the settings were stored. */
    val saved = _saved.receiveAsFlow()

    init {
        viewModelScope.launch {
            userStore.user.collect { user ->
                if (user == null) return@collect
                _state.update {
                    it.copy(
                        chatThreshold = user.chatThreshold ?: it.chatThreshold,
                        notifyOnPublish = user.notifyOnPublish ?: it.notifyOnPublish,
                        notifyOnFollow = user.notifyOnFollow ?: it.notifyOnFollow,
                        notifyOnReply = user.notifyOnReply ?: it.notifyOnReply
                    )
                }
            }
        }
    }

    fun setChatThreshold(value: Int) = _state.update { it.copy(chatThreshold = value.coerceIn(0, 100)) }

    fun setNotification(toggle: NotificationToggle, enabled: Boolean) = _state.update {
        val updated = when (toggle) {
            NotificationToggle.Publish -> it.copy(notifyOnPublish = enabled)
            NotificationToggle.Follow -> it.copy(notifyOnFollow = enabled)
            NotificationToggle.Reply -> it.copy(notifyOnReply = enabled)
        }
        if (enabled) updated.copy(permissionDenied = false) else updated
    }

    /** The system refused notifications while the user tried to switch one on. */
    fun onPermissionDenied() = _state.update { it.copy(permissionDenied = true) }

    /**
     * Saves the settings. Like iOS, when a notification toggle is on without notification permission all
     * toggles are switched off and the user is told how to allow notifications.
     */
    fun save(hasNotificationPermission: Boolean) {
        val current = _state.value
        if (current.isSaving) return
        if (current.anyNotificationOn && !hasNotificationPermission) {
            _state.update {
                it.copy(notifyOnPublish = false, notifyOnFollow = false, notifyOnReply = false, permissionDenied = true)
            }
            return
        }
        _state.update { it.copy(isSaving = true, errorMessage = null, permissionDenied = false) }
        viewModelScope.launch {
            try {
                val user = api.updateCommunicationSettings(
                    chatThreshold = current.chatThreshold,
                    notifyOnPublish = current.notifyOnPublish,
                    notifyOnFollow = current.notifyOnFollow,
                    notifyOnReply = current.notifyOnReply,
                    isOnboarding = isOnboarding
                )
                userStore.setUser(user)
                _state.update { it.copy(isSaving = false) }
                _saved.trySend(Unit)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                val message = e.message?.takeIf { it.isNotBlank() }?.let { UiMessage.Text(it) } ?: UiMessage.Res(R.string.common_unknown_error)
                _state.update { it.copy(isSaving = false, errorMessage = message) }
            }
        }
    }
}
