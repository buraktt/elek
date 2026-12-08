package app.elek.elek.notifications

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import app.elek.elek.data.ApiService
import app.elek.elek.data.TokenStorage
import app.elek.elek.data.UserStore
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

/**
 * FCM token handling and device registration (iOS `NotificationManager`).
 *
 * Firebase only works when `android/app/google-services.json` was present at build time;
 * otherwise every method is a no-op. The permission prompt is shown by the UI after login
 * (see ElekApp `NotificationPermissionEffect`) or from CommunicationSettingsScreen; both call [onPermissionResult].
 */
class NotificationManager(
    private val context: Context,
    private val api: ApiService,
    private val tokenStorage: TokenStorage,
    private val userStore: UserStore
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    private val _fcmToken = MutableStateFlow<String?>(null)
    val fcmToken: StateFlow<String?> = _fcmToken

    val isFirebaseAvailable: Boolean
        get() = FirebaseApp.getApps(context).isNotEmpty()

    /** True when the app may post notifications (always true below Android 13 unless disabled in settings). */
    fun hasPermission(): Boolean {
        val granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        return granted && NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    /** Whether the runtime permission dialog can still be shown (Android 13+). */
    fun needsRuntimePermission(): Boolean = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
        ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED

    /** Call after the permission dialog finished. */
    fun onPermissionResult(granted: Boolean) {
        if (granted) refreshToken()
    }

    /** Called by the messaging service when FCM issued a new token. */
    fun onNewToken(token: String) {
        _fcmToken.value = token
        registerDevice()
    }

    /** Fetches the current FCM token and registers the device. */
    fun refreshToken() {
        if (!isFirebaseAvailable) return
        scope.launch {
            try {
                val token = FirebaseMessaging.getInstance().token.await()
                _fcmToken.value = token
                registerDevice()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w(TAG, "Failed to get FCM token", e)
            }
        }
    }

    /** Registers the device with the API when a token and a login exist. */
    fun registerDevice() {
        val token = _fcmToken.value ?: return
        if (tokenStorage.getAccessToken() == null) return
        scope.launch {
            try {
                api.registerDevice(token, userStore.deviceId(), "android")
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w(TAG, "Failed to register device", e)
            }
        }
    }

    private companion object {
        const val TAG = "NotificationManager"
    }
}
