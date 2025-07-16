package app.elek.elek.user.data.repository

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import app.elek.elek.api.ApiService
import app.elek.elek.auth.AuthResponse
import app.elek.elek.user.domain.repository.UserRepository
import app.elek.elek.user.dto.UpdateCategoriesDto
import app.elek.elek.user.dto.UpdateUserInfoBody
import app.elek.elek.user.dto.User
import io.ktor.client.call.body
import io.ktor.client.request.get
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

class UserRepositoryImpl(private val dataStore: DataStore<Preferences>) : UserRepository {

    override suspend fun saveTokens(authResponse: AuthResponse) {
        dataStore.edit { preferences ->
            preferences[ACCESS_TOKEN] = authResponse.accessToken
            preferences[REFRESH_TOKEN] = authResponse.refreshToken
        }
    }

    override fun getAccessToken(): Flow<String?> {
        return dataStore.data.map { preferences ->
            preferences[ACCESS_TOKEN]
        }
    }

    override fun getRefreshToken(): Flow<String?> {
        return dataStore.data.map { preferences ->
            preferences[REFRESH_TOKEN]
        }
    }

    override suspend fun clearTokens() {
        dataStore.edit { preferences ->
            preferences.remove(ACCESS_TOKEN)
            preferences.remove(REFRESH_TOKEN)
        }
    }

    override suspend fun updateUserInfo(body: UpdateUserInfoBody) {
        // No-op
    }

    override suspend fun getMe(): User? {
        val token = getAccessToken().first()
        return ApiService(token).client.get("/user/me").body()
    }

    override suspend fun updateCategories(updateCategoriesDto: UpdateCategoriesDto) {
        val token = getAccessToken().first()
        return ApiService(token).updateCategories(updateCategoriesDto)
    }

    companion object {
        private val ACCESS_TOKEN = stringPreferencesKey("access_token")
        private val REFRESH_TOKEN = stringPreferencesKey("refresh_token")
    }
}
