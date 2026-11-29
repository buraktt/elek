package app.elek.elek.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKeys

/** Stores access and refresh tokens in encrypted preferences (the Android counterpart of the iOS Keychain wrapper). */
class TokenStorage(context: Context) {
    private val prefs: SharedPreferences = createPrefs(context.applicationContext)

    fun getAccessToken(): String? = prefs.getString(ACCESS, null)

    fun getRefreshToken(): String? = prefs.getString(REFRESH, null)

    fun hasRefreshToken(): Boolean = !getRefreshToken().isNullOrEmpty()

    fun storeTokens(accessToken: String, refreshToken: String) {
        prefs.edit().putString(ACCESS, accessToken).putString(REFRESH, refreshToken).apply()
    }

    fun clearTokens() {
        prefs.edit().remove(ACCESS).remove(REFRESH).apply()
    }

    private companion object {
        const val FILE = "elek_secure_prefs"
        const val ACCESS = "access_token"
        const val REFRESH = "refresh_token"

        fun createPrefs(context: Context): SharedPreferences = try {
            EncryptedSharedPreferences.create(
                FILE,
                MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC),
                context,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (e: Exception) {
            // A corrupted keystore must not lock the user out; start with an empty store.
            context.deleteSharedPreferences(FILE)
            context.getSharedPreferences("${FILE}_fallback", Context.MODE_PRIVATE)
        }
    }
}
