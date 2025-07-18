package app.elek.elek.user.data.repository

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import app.elek.elek.api.ApiService
import app.elek.elek.auth.AuthResponse
import app.elek.elek.user.domain.repository.UserRepository
import app.elek.elek.user.dto.UpdateCategoriesDto
import app.elek.elek.user.dto.UpdateUserInfoBody
import app.elek.elek.user.dto.User
import io.ktor.client.call.body
import io.ktor.client.request.get
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "user_preferences")

class UserRepositoryImpl(
    private val context: Context,
) : UserRepository {

    private val _onTokenRefreshed = MutableSharedFlow<Unit>()
    override val onTokenRefreshed = _onTokenRefreshed.asSharedFlow()

    private val apiService: ApiService by lazy {
        ApiService(this)
    }

    override suspend fun saveTokens(authResponse: AuthResponse) {
        context.dataStore.edit { preferences ->
            preferences[ACCESS_TOKEN] = authResponse.accessToken
            preferences[REFRESH_TOKEN] = authResponse.refreshToken
        }
        _onTokenRefreshed.emit(Unit)
    }

    override fun getAccessToken(): Flow<String?> {
        return context.dataStore.data.map { preferences ->
            preferences[ACCESS_TOKEN]
        }
    }

    override fun getRefreshToken(): Flow<String?> {
        return context.dataStore.data.map { preferences ->
            preferences[REFRESH_TOKEN]
        }
    }

    override suspend fun clearTokens() {
        context.dataStore.edit { preferences ->
            preferences.remove(ACCESS_TOKEN)
            preferences.remove(REFRESH_TOKEN)
        }
    }

    override suspend fun updateUserInfo(body: UpdateUserInfoBody) {
        // No-op
    }

    override suspend fun getMe(): User? {
        return try {
            apiService.client.get("/user/me").body()
        } catch (e: Exception) {
            null
        }
    }

    override suspend fun updateCategories(updateCategoriesDto: UpdateCategoriesDto) {
        android.util.Log.d("UserRepositoryImpl", "Updating categories: $updateCategoriesDto")
        apiService.updateCategories(updateCategoriesDto)
    }

    override suspend fun refreshAccessToken(refreshToken: String): AuthResponse? {
        return try {
            apiService.refreshToken(refreshToken)
        } catch (e: Exception) {
            null
        }
    }

    override suspend fun logout() {
        clearTokens()
        // todo navigate to login screen
    }

    companion object {
        private val ACCESS_TOKEN = stringPreferencesKey("access_token")
        private val REFRESH_TOKEN = stringPreferencesKey("refresh_token")
    }
}
