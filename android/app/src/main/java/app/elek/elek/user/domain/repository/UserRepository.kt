package app.elek.elek.user.domain.repository

import app.elek.elek.auth.AuthResponse
import app.elek.elek.user.dto.UpdateCategoriesDto
import app.elek.elek.user.dto.UpdateUserInfoBody
import app.elek.elek.user.dto.User
import kotlinx.coroutines.flow.Flow

interface UserRepository {
    val onTokenRefreshed: Flow<Unit>
    suspend fun saveTokens(authResponse: AuthResponse)
    fun getAccessToken(): Flow<String?>
    fun getRefreshToken(): Flow<String?>
    suspend fun clearTokens()
    suspend fun updateUserInfo(body: UpdateUserInfoBody)
    suspend fun getMe(): User?
    suspend fun updateCategories(updateCategoriesDto: UpdateCategoriesDto)
    suspend fun refreshAccessToken(refreshToken: String): AuthResponse?
    suspend fun logout()
}
