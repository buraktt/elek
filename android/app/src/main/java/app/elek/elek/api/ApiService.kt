package app.elek.elek.api

import app.elek.elek.BuildConfig
import app.elek.elek.api.dto.CreateReactionRequest
import app.elek.elek.api.dto.ReactionResponse
import app.elek.elek.api.dto.SaveVoteRequest
import app.elek.elek.auth.AuthResponse
import app.elek.elek.auth.RefreshTokenRequest
import app.elek.elek.user.domain.repository.UserRepository
import app.elek.elek.user.dto.Category
import app.elek.elek.user.dto.UpdateCategoriesDto
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.engine.android.Android
import io.ktor.client.plugins.auth.Auth
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.plugins.defaultRequest
import io.ktor.client.request.get
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.json.Json

class ApiService(private val userRepository: UserRepository) {

    val client = HttpClient(Android) {
        install(ContentNegotiation) {
            json(Json {
                prettyPrint = true
                isLenient = true
                ignoreUnknownKeys = true
            })
        }
        install(Auth) {
            bearer(userRepository)
        }
        defaultRequest {
            url(BuildConfig.API_URL)
        }
    }

    suspend fun listCategories(): List<Category> {
        return client.get("/category/listCategories").body()
    }

    suspend fun updateCategories(updateCategoriesDto: UpdateCategoriesDto) {
        client.post("/user/updateCategories") {
            contentType(ContentType.Application.Json)
            setBody(updateCategoriesDto)
        }
    }

    suspend fun getNextQuestion(): app.elek.elek.answer.Question {
        println("Fetching next question from /question/getNextQuestion")
        return client.get("/question/getNextQuestion").body()
    }

    suspend fun saveVote(request: SaveVoteRequest) {
        client.post("/vote/saveVote") {
            contentType(ContentType.Application.Json)
            setBody(request)
        }
    }

    suspend fun getQuestion(id: String): app.elek.elek.answer.Question {
        return client.get("/question/$id").body()
    }

    suspend fun createReaction(request: app.elek.elek.api.dto.CreateReactionRequest): ReactionResponse? {
        return client.post("/reaction/create") {
            contentType(ContentType.Application.Json)
            setBody(request)
        }.body()
    }

    suspend fun getMyVotes(before: String? = null): List<app.elek.elek.bottom_nav.MyVote> {
        return client.get("/vote/getMyVotes") {
            if (before != null) {
                url {
                    parameters.append("before", before)
                }
            }
        }.body()
    }

    suspend fun refreshToken(refreshToken: String): AuthResponse {
        return client.post("/user/refreshAccessToken") {
            contentType(ContentType.Application.Json)
            setBody(RefreshTokenRequest(refreshToken))
        }.body()
    }
}
