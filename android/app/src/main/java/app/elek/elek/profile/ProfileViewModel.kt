package app.elek.elek.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.Profile
import app.elek.elek.data.UserStore
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class ProfileUiState(
    val isLoading: Boolean = true,
    val profile: Profile? = null,
    val isOwnProfile: Boolean = false,
    val isUserNotFound: Boolean = false,
    val loadError: String? = null,
    val actionError: String? = null,
    val showMessageInput: Boolean = false,
    val messageContent: String = "",
    val isSending: Boolean = false
)

sealed class ProfileEvent {
    class OpenChat(val chatId: String) : ProfileEvent()
    object Blocked : ProfileEvent()
}

class ProfileViewModel(
    private val api: ApiService,
    private val userStore: UserStore,
    private val userId: String
) : ViewModel() {
    private val _state = MutableStateFlow(ProfileUiState(isOwnProfile = userStore.user.value?.id == userId))
    val state: StateFlow<ProfileUiState> = _state

    private val eventChannel = Channel<ProfileEvent>(Channel.BUFFERED)
    val events = eventChannel.receiveAsFlow()

    init {
        load()
    }

    fun load() {
        _state.update { it.copy(isLoading = true, loadError = null, isUserNotFound = false) }
        viewModelScope.launch {
            runCatchingApi { api.fetchProfile(userId) }
                .onSuccess { profile ->
                    val similarity = runCatchingApi { api.fetchSimilarity(userId) }.getOrNull()?.similarity
                    _state.update { it.copy(isLoading = false, profile = profile.copy(similarity = similarity)) }
                }
                .onFailure { error ->
                    val notFound = (error as? ApiException)?.code == USER_NOT_FOUND
                    _state.update {
                        it.copy(isLoading = false, isUserNotFound = notFound, loadError = if (notFound) null else error.message)
                    }
                }
        }
    }

    fun toggleFollow() {
        val profile = _state.value.profile ?: return
        viewModelScope.launch {
            val result = runCatchingApi {
                if (profile.isFollowing) api.unfollow("user", userId) else api.follow("user", userId)
            }
            result.onSuccess { updateProfile { it.copy(isFollowing = !profile.isFollowing) } }
                .onFailure { error -> _state.update { it.copy(actionError = error.message ?: "") } }
        }
    }

    fun showMessageInput() {
        _state.update { it.copy(showMessageInput = true) }
    }

    fun onMessageChange(text: String) {
        _state.update { it.copy(messageContent = text.take(MAX_MESSAGE_LENGTH)) }
    }

    fun sendMessage() {
        val current = _state.value
        val text = current.messageContent.trim()
        if (text.isEmpty() || current.isSending) return
        _state.update { it.copy(isSending = true) }
        viewModelScope.launch {
            runCatchingApi { api.createChat(userId, text) }
                .onSuccess { response ->
                    _state.update {
                        it.copy(
                            isSending = false,
                            messageContent = "",
                            showMessageInput = false,
                            profile = it.profile?.copy(chatId = response.id)
                        )
                    }
                    eventChannel.send(ProfileEvent.OpenChat(response.id))
                }
                .onFailure { error -> _state.update { it.copy(isSending = false, actionError = error.message ?: "") } }
        }
    }

    fun openChat() {
        val chatId = _state.value.profile?.chatId
        if (!chatId.isNullOrEmpty()) eventChannel.trySend(ProfileEvent.OpenChat(chatId))
    }

    fun block() {
        viewModelScope.launch {
            runCatchingApi { api.blockUser(userId) }
                .onSuccess { eventChannel.send(ProfileEvent.Blocked) }
                .onFailure { error -> _state.update { it.copy(actionError = error.message ?: "") } }
        }
    }

    fun consumeActionError() {
        _state.update { it.copy(actionError = null) }
    }

    private fun updateProfile(transform: (Profile) -> Profile) {
        _state.update { state -> state.copy(profile = state.profile?.let(transform)) }
    }

    private companion object {
        const val USER_NOT_FOUND = "USER_NOT_FOUND"
        const val MAX_MESSAGE_LENGTH = 500
    }
}
