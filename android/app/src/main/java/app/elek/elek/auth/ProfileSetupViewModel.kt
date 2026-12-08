package app.elek.elek.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.R
import app.elek.elek.data.ApiService
import app.elek.elek.data.User
import app.elek.elek.data.UserStore
import app.elek.elek.profile.ImageResult
import app.elek.elek.profile.runCatchingApi
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** The same limit the API enforces on `POST /user/completeProfile`. */
internal const val MAX_NAME_LENGTH = 60

data class ProfileSetupUiState(
    val name: String = "",
    val isUploading: Boolean = false,
    val isSaving: Boolean = false,
    val errorMessage: UiMessage? = null
) {
    val isFormValid: Boolean get() = name.trim().let { it.isNotEmpty() && it.length <= MAX_NAME_LENGTH }
}

/**
 * Profile step after the first login (server state `profile`): a photo and the name, which starts as the
 * name from Google. Saving stores the user the server answers with, whose empty state routes on to home
 * (iOS `ProfileSetupScreen`).
 */
class ProfileSetupViewModel(
    private val api: ApiService,
    private val userStore: UserStore,
    private val imageDispatcher: CoroutineDispatcher = Dispatchers.Default
) : ViewModel() {
    val user: StateFlow<User?> = userStore.user

    private val _state = MutableStateFlow(ProfileSetupUiState(name = userStore.user.value?.name.orEmpty()))
    val state: StateFlow<ProfileSetupUiState> = _state.asStateFlow()

    fun onNameChange(name: String) = _state.update { it.copy(name = name, errorMessage = null) }

    fun onCameraUnavailable() = _state.update { it.copy(errorMessage = UiMessage.Res(R.string.profile_photo_no_camera)) }

    /** Runs [prepare] off the main thread, then uploads the resulting JPEG (start, PUT to the signed URL, finalize). */
    fun onImageSelected(prepare: () -> ImageResult) {
        viewModelScope.launch {
            when (val result = withContext(imageDispatcher) { prepare() }) {
                is ImageResult.Ready -> upload(result.jpeg)
                ImageResult.TooSmall -> _state.update { it.copy(errorMessage = UiMessage.Res(R.string.profile_photo_too_small)) }
                ImageResult.Failed -> _state.update { it.copy(errorMessage = UiMessage.Res(R.string.profile_photo_failed)) }
            }
        }
    }

    private suspend fun upload(jpeg: ByteArray) {
        _state.update { it.copy(isUploading = true, errorMessage = null) }
        val result = runCatchingApi {
            val upload = api.startUpload()
            api.uploadImage(upload.signedUrl, jpeg)
            api.finalizeUpload(upload.id)
        }
        result.onSuccess { response ->
            userStore.setUser(
                userStore.user.value?.copy(profileImage = response.profileImage, isProfileImageSafe = response.isProfileImageSafe)
            )
        }
        _state.update {
            it.copy(isUploading = false, errorMessage = if (result.isFailure) UiMessage.Res(R.string.profile_photo_failed) else null)
        }
    }

    fun removePhoto() {
        viewModelScope.launch {
            runCatchingApi { api.removeProfileImage() }.onSuccess {
                userStore.setUser(userStore.user.value?.copy(profileImage = null, isProfileImageSafe = true))
            }
        }
    }

    fun submit() {
        val current = _state.value
        if (current.isSaving || current.isUploading) return
        if (!current.isFormValid) {
            _state.update { it.copy(errorMessage = UiMessage.Res(R.string.main_profile_setup_name_required)) }
            return
        }
        _state.update { it.copy(isSaving = true, errorMessage = null) }
        viewModelScope.launch {
            runCatchingApi { api.completeProfile(current.name.trim()) }
                .onSuccess { user ->
                    userStore.setUser(user)
                    _state.update { it.copy(isSaving = false) }
                }
                .onFailure { e ->
                    val message = e.message?.takeIf { it.isNotBlank() }?.let { UiMessage.Text(it) }
                        ?: UiMessage.Res(R.string.main_profile_setup_failed)
                    _state.update { it.copy(isSaving = false, errorMessage = message) }
                }
        }
    }
}
