package app.elek.elek.data

import android.content.Context
import android.provider.Settings
import android.util.Log
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** Current user, kept in memory for the whole app (iOS `UserStore`). Routing depends on [User.state]. */
class UserStore(
    private val context: Context,
    private val api: ApiService,
    private val tokenStorage: TokenStorage
) {
    private val _user = MutableStateFlow<User?>(null)
    val user: StateFlow<User?> = _user

    fun setUser(user: User?) {
        _user.value = user
    }

    /** Re-reads /user/me; failures keep the old value. */
    suspend fun refresh() {
        try {
            _user.value = api.fetchUser()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Error fetching user", e)
        }
    }

    fun deviceId(): String = Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID) ?: "unknown"

    /** Unregisters the device, clears tokens, signs out of Google and forgets the user. */
    suspend fun logout() {
        try {
            api.unregisterDevice(deviceId())
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Failed to unregister device", e)
        }
        clearLocalSession()
    }

    /** Clears local session state without talking to the server (used when a token refresh failed). */
    suspend fun clearLocalSession() {
        tokenStorage.clearTokens()
        try {
            CredentialManager.create(context).clearCredentialState(ClearCredentialStateRequest())
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Google sign out failed", e)
        }
        _user.value = null
    }

    private companion object {
        const val TAG = "UserStore"
    }
}
