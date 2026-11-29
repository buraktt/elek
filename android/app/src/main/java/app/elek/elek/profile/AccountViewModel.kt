package app.elek.elek.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiService
import app.elek.elek.data.User
import app.elek.elek.data.UserStore
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

enum class AccountMessage { ImageTooSmall, ImageFailed, NoCamera }

data class AccountUiState(val isUploading: Boolean = false, val message: AccountMessage? = null)

class AccountViewModel(
    private val api: ApiService,
    private val userStore: UserStore,
    private val imageDispatcher: CoroutineDispatcher = Dispatchers.Default
) : ViewModel() {
    val user: StateFlow<User?> = userStore.user

    private val _state = MutableStateFlow(AccountUiState())
    val state: StateFlow<AccountUiState> = _state

    fun consumeMessage() {
        _state.update { it.copy(message = null) }
    }

    fun onCameraUnavailable() {
        _state.update { it.copy(message = AccountMessage.NoCamera) }
    }

    /** Runs [prepare] off the main thread, then uploads the resulting JPEG (start, PUT to the signed URL, finalize). */
    fun onImageSelected(prepare: () -> ImageResult) {
        viewModelScope.launch {
            when (val result = withContext(imageDispatcher) { prepare() }) {
                is ImageResult.Ready -> upload(result.jpeg)
                ImageResult.TooSmall -> _state.update { it.copy(message = AccountMessage.ImageTooSmall) }
                ImageResult.Failed -> _state.update { it.copy(message = AccountMessage.ImageFailed) }
            }
        }
    }

    private suspend fun upload(jpeg: ByteArray) {
        _state.update { it.copy(isUploading = true) }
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
            it.copy(isUploading = false, message = if (result.isFailure) AccountMessage.ImageFailed else it.message)
        }
    }

    fun removePhoto() {
        viewModelScope.launch {
            runCatchingApi { api.removeProfileImage() }.onSuccess {
                userStore.setUser(userStore.user.value?.copy(profileImage = null, isProfileImageSafe = true))
            }
        }
    }

    fun logout(onLoggedOut: () -> Unit) {
        viewModelScope.launch {
            userStore.logout()
            onLoggedOut()
        }
    }
}

/** Full years between a `yyyy-MM-dd` birthday and [now]; null when the birthday cannot be parsed. */
fun calculateAge(birthday: String, now: Date = Date()): Int? {
    val format = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { isLenient = false }
    val date = try {
        format.parse(birthday)
    } catch (e: java.text.ParseException) {
        null
    } ?: return null
    val born = Calendar.getInstance().apply { time = date }
    val today = Calendar.getInstance().apply { time = now }
    var age = today.get(Calendar.YEAR) - born.get(Calendar.YEAR)
    val monthDay = { c: Calendar -> c.get(Calendar.MONTH) * 100 + c.get(Calendar.DAY_OF_MONTH) }
    if (monthDay(today) < monthDay(born)) age--
    return age
}
