package app.elek.elek.api

import app.elek.elek.user.domain.repository.UserRepository
import io.ktor.client.plugins.auth.Auth
import io.ktor.client.plugins.auth.providers.BearerTokens
import io.ktor.client.plugins.auth.providers.bearer
import kotlinx.coroutines.flow.first

fun Auth.bearer(userRepository: UserRepository) {
    bearer {
        loadTokens {
            userRepository.getAccessToken().first()?.let { accessToken ->
                userRepository.getRefreshToken().first()?.let { refreshToken ->
                    BearerTokens(accessToken, refreshToken)
                }
            }
        }
        refreshTokens {
            val refreshToken = userRepository.getRefreshToken().first()
            if (refreshToken == null) {
                userRepository.logout()
                return@refreshTokens null
            }

            val response = userRepository.refreshAccessToken(refreshToken)

            if (response != null) {
                userRepository.saveTokens(response)
                BearerTokens(response.accessToken, response.refreshToken)
            } else {
                userRepository.logout()
                null
            }
        }
    }
}
