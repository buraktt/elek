package app.elek.elek.user.domain.repository

import app.elek.elek.auth.AuthResponse
import kotlinx.coroutines.flow.Flow

interface UserRepository {
    suspend fun saveTokens(authResponse: AuthResponse)
    fun getAccessToken(): Flow<String?>
    fun getRefreshToken(): Flow<String?>
    suspend fun clearTokens()
}
