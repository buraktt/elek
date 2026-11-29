package app.elek.elek.data

import app.elek.elek.BuildConfig
import io.ktor.client.HttpClient
import io.ktor.client.engine.cio.CIO
import io.ktor.client.request.header
import io.ktor.client.request.parameter
import io.ktor.client.request.request
import io.ktor.client.request.setBody
import io.ktor.client.request.url
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpMethod
import io.ktor.http.contentType
import io.ktor.http.isSuccess
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

/** Error returned by [ApiService]. [statusCode] is 0 for transport/decoding errors. */
class ApiException(
    message: String,
    val statusCode: Int = 0,
    val code: String? = null,
    val data: BadgeErrorData? = null,
    cause: Throwable? = null
) : Exception(message, cause) {
    val isUnauthorized: Boolean get() = statusCode == 401
}

/**
 * HTTP client for the elek API. Same contract as the iOS `ApiService`: bearer token on every request,
 * one token refresh and retry on HTTP 401, and [sessionExpired] when the refresh fails.
 */
@OptIn(kotlinx.serialization.ExperimentalSerializationApi::class)
class ApiService(
    private val tokenStorage: TokenStorage,
    private val baseUrl: String = BuildConfig.API_URL
) {
    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
        explicitNulls = false
        encodeDefaults = true
    }

    private val client = HttpClient(CIO) { expectSuccess = false }
    private val refreshMutex = Mutex()

    private val _sessionExpired = MutableSharedFlow<Unit>(extraBufferCapacity = 1)

    /** Emits when a token refresh failed and the tokens were cleared (iOS: `didFailToRefreshToken`). */
    val sessionExpired: SharedFlow<Unit> = _sessionExpired

    // ---- auth -------------------------------------------------------------------------------

    suspend fun fetchUser(): User = get("/user/me", User.serializer())

    suspend fun loginWithGoogle(idToken: String): AuthTokens = post("/user/loginWithGoogle", obj { put("idToken", idToken) }, AuthTokens.serializer(), authenticated = false)

    /** Sends the one-time password mail (iOS LoginScreen `validateAndRegister`). */
    suspend fun registerWithEmail(email: String) {
        requestRaw(HttpMethod.Post, "/user/register", obj { put("email", email) }, emptyMap(), authenticated = false)
    }

    suspend fun loginWithEmail(email: String, password: String): AuthTokens = post(
        "/user/loginWithEmail",
        obj {
            put("email", email)
            put("password", password)
        },
        AuthTokens.serializer(),
        authenticated = false
    )

    suspend fun registerDevice(deviceToken: String, deviceId: String, platform: String) {
        postUnit(
            "/device/register",
            obj {
                put("deviceToken", deviceToken)
                put("device", deviceId)
                put("platform", platform)
            }
        )
    }

    suspend fun unregisterDevice(deviceId: String) {
        postUnit("/device/unregister", obj { put("device", deviceId) })
    }

    // ---- user -------------------------------------------------------------------------------

    suspend fun fetchProfile(userId: String): Profile = get("/user/$userId", Profile.serializer())

    suspend fun fetchSimilarity(userId: String): Similarity = get("/user/$userId/similarity", Similarity.serializer())

    suspend fun fetchBadges(userId: String): List<Badge> = getList("/badge/$userId", Badge.serializer())

    suspend fun updateUserInfo(info: Map<String, String>): User = post("/user/updateInfo", obj { info.forEach { (k, v) -> put(k, v) } }, User.serializer())

    suspend fun listCategories(): List<Category> = getList("/category/listCategories", Category.serializer())

    suspend fun updateCategories(categories: List<String>, isOnboarding: Boolean): List<String> = post(
        "/user/updateCategories",
        buildJsonObject {
            put("categories", kotlinx.serialization.json.JsonArray(categories.map { kotlinx.serialization.json.JsonPrimitive(it) }))
            put("isOnboarding", isOnboarding)
        },
        UpdateCategoriesResponse.serializer()
    ).categories

    suspend fun getSimilarUsers(): List<SimilarUser> = getList("/user/similar", SimilarUser.serializer())

    suspend fun updateCommunicationSettings(
        chatThreshold: Int,
        notifyOnPublish: Boolean,
        notifyOnFollow: Boolean,
        notifyOnReply: Boolean,
        isOnboarding: Boolean = false
    ): User = post(
        "/user/updateCommunicationSettings",
        buildJsonObject {
            put("chatThreshold", chatThreshold)
            put("notifyOnPublish", notifyOnPublish)
            put("notifyOnFollow", notifyOnFollow)
            put("notifyOnReply", notifyOnReply)
            put("isOnboarding", isOnboarding)
        },
        User.serializer()
    )

    suspend fun deleteAccount() {
        requestRaw(HttpMethod.Delete, "/user/deleteAccount", null, emptyMap())
    }

    suspend fun blockUser(userId: String) = postUnit("/user/block", obj { put("blockedUserId", userId) })

    suspend fun unblockUser(userId: String) = postUnit("/user/unblock", obj { put("blockedUserId", userId) })

    suspend fun getBlockedUsers(before: String? = null, after: String? = null): List<BlockedUser> = getList("/user/blocked_users", BlockedUser.serializer(), paging(before, after))

    // ---- profile image ----------------------------------------------------------------------

    suspend fun startUpload(): UploadResponse = post("/user/uploadImage", null, UploadResponse.serializer())

    /** PUTs the JPEG bytes to the signed storage URL (no bearer token). */
    suspend fun uploadImage(signedUrl: String, jpeg: ByteArray) {
        val response = try {
            client.request {
                method = HttpMethod.Put
                url(signedUrl)
                contentType(ContentType.Image.JPEG)
                setBody(jpeg)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            throw ApiException(e.message ?: "Failed to upload image", cause = e)
        }
        if (!response.status.isSuccess()) throw ApiException("Failed to upload image", response.status.value)
    }

    suspend fun finalizeUpload(imageId: String): UpdateProfileImageResponse = post("/user/finalizeUploadImage", obj { put("imageId", imageId) }, UpdateProfileImageResponse.serializer())

    suspend fun removeProfileImage() = postUnit("/user/removeProfileImage", null)

    // ---- questions and votes ----------------------------------------------------------------

    suspend fun getNextQuestion(): Question = get("/question/getNextQuestion", Question.serializer())

    suspend fun getLastQuestion(): Question = get("/question/getLastQuestion", Question.serializer())

    suspend fun getQuestion(id: String): Question = get("/question/$id", Question.serializer())

    suspend fun getQuestionForVote(id: String): Question = get("/question/$id/forVote", Question.serializer())

    suspend fun saveVote(questionId: String, choiceId: String?) {
        postUnit(
            "/vote/saveVote",
            obj {
                put("questionId", questionId)
                if (choiceId != null) put("choiceId", choiceId)
            }
        )
    }

    suspend fun getMyVotes(before: String? = null, after: String? = null): List<Vote> = getList("/vote/getMyVotes", Vote.serializer(), paging(before, after))

    suspend fun getVoters(choiceId: String, before: String? = null): List<Voter> = getList("/vote/$choiceId/voters", Voter.serializer(), paging(before, null))

    /** Returns null when the server answers without a body (iOS treats that as success). */
    suspend fun createReaction(type: String, parent: String, reaction: String): ReactionResponse? {
        val text = requestRaw(
            HttpMethod.Post,
            "/reaction/create",
            obj {
                put("type", type)
                put("parent", parent)
                put("reaction", reaction)
            },
            emptyMap()
        )
        if (text.isBlank() || text == "null") return null
        return decode(text, ReactionResponse.serializer())
    }

    // ---- feed -------------------------------------------------------------------------------

    suspend fun getFeed(before: String? = null, after: String? = null): List<FeedItem> = getList("/feed/list", FeedItem.serializer(), paging(before, after))

    suspend fun getFeedCount(after: String?): Int = get("/feed/count", FeedCount.serializer(), paging(null, after)).count

    // ---- comments ---------------------------------------------------------------------------

    suspend fun getComments(type: String, parent: String, before: String?): List<Comment> = getList("/comment/$type/$parent", Comment.serializer(), paging(before, null))

    suspend fun createComment(type: String, parent: String, text: String): Comment = post(
        "/comment/create",
        obj {
            put("type", type)
            put("parent", parent)
            put("text", text)
        },
        Comment.serializer()
    )

    // ---- chat -------------------------------------------------------------------------------

    suspend fun getChats(before: String?): List<Chat> = getList("/chats", Chat.serializer(), paging(before, null))

    suspend fun createChat(withUserId: String, message: String): CreateChatResponse = post(
        "/chat/create",
        obj {
            put("with", withUserId)
            put("message", message)
        },
        CreateChatResponse.serializer()
    )

    suspend fun getChat(chatId: String): Chat = get("/chat/$chatId", Chat.serializer())

    suspend fun viewChat(chatId: String) = postUnit("/chat/$chatId/view", null)

    suspend fun getMessages(chatId: String, before: String?): List<Message> = getList("/chat/$chatId/messages", Message.serializer(), paging(before, null))

    suspend fun createMessage(chatId: String, content: String, replyTo: String?): Message = post(
        "/chat/$chatId/messages/create",
        obj {
            put("content", content)
            if (replyTo != null) put("replyTo", replyTo)
        },
        Message.serializer()
    )

    // ---- following --------------------------------------------------------------------------

    suspend fun follow(type: String, parentId: String) = postUnit(
        "/following/follow",
        obj {
            put("type", type)
            put("parent", parentId)
        }
    )

    suspend fun unfollow(type: String, parent: String) = postUnit(
        "/following/unfollow",
        obj {
            put("type", type)
            put("parent", parent)
        }
    )

    suspend fun getFollowedQuestions(before: String? = null, after: String? = null): List<FollowedQuestion> = getList("/following/question/list", FollowedQuestion.serializer(), paging(before, after))

    suspend fun getFollowingUsers(before: String? = null, after: String? = null): List<FollowedUser> = getList("/following/user/list", FollowedUser.serializer(), paging(before, after))

    // ---- plumbing ---------------------------------------------------------------------------

    private fun obj(block: kotlinx.serialization.json.JsonObjectBuilder.() -> Unit): JsonObject = buildJsonObject(block)

    private fun paging(before: String?, after: String?): Map<String, String> = buildMap {
        if (before != null) put("before", before)
        if (after != null) put("after", after)
    }

    private suspend fun <T> get(path: String, serializer: KSerializer<T>, query: Map<String, String> = emptyMap()): T = decode(requestRaw(HttpMethod.Get, path, null, query), serializer)

    /** Lists decode a missing or `null` body as an empty list, like the iOS client. */
    private suspend fun <T> getList(
        path: String,
        serializer: KSerializer<T>,
        query: Map<String, String> = emptyMap()
    ): List<T> {
        val text = requestRaw(HttpMethod.Get, path, null, query)
        if (text.isBlank() || text.trim() == "null") return emptyList()
        return decode(text, ListSerializer(serializer))
    }

    private suspend fun <T> post(
        path: String,
        body: JsonObject?,
        serializer: KSerializer<T>,
        authenticated: Boolean = true
    ): T = decode(requestRaw(HttpMethod.Post, path, body, emptyMap(), authenticated), serializer)

    private suspend fun postUnit(path: String, body: JsonObject?) {
        requestRaw(HttpMethod.Post, path, body, emptyMap())
    }

    private fun <T> decode(text: String, serializer: KSerializer<T>): T = try {
        json.decodeFromString(serializer, text)
    } catch (e: Exception) {
        throw ApiException("Failed to decode response: ${e.message}", cause = e)
    }

    /** Sends the request, refreshes the token once on 401 and returns the response body text. */
    private suspend fun requestRaw(
        method: HttpMethod,
        path: String,
        body: JsonObject?,
        query: Map<String, String>,
        authenticated: Boolean = true
    ): String {
        var response = send(method, path, body, query, authenticated)
        if (response.status.value == 401 && authenticated) {
            val tokenBeforeRefresh = tokenStorage.getAccessToken()
            if (!refreshToken(tokenBeforeRefresh)) {
                throw ApiException("Token refresh failed", 401)
            }
            response = send(method, path, body, query, authenticated)
        }
        val text = response.bodyAsText()
        if (response.status.isSuccess()) return text
        throw toApiException(response.status.value, text)
    }

    private suspend fun send(
        method: HttpMethod,
        path: String,
        body: JsonObject?,
        query: Map<String, String>,
        authenticated: Boolean
    ): HttpResponse = try {
        client.request {
            this.method = method
            url(baseUrl.trimEnd('/') + path)
            if (authenticated) header("Authorization", "Bearer ${tokenStorage.getAccessToken().orEmpty()}")
            query.forEach { (k, v) -> parameter(k, v) }
            if (body != null) {
                contentType(ContentType.Application.Json)
                setBody(body.toString())
            }
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        throw ApiException(e.message ?: "Network error", cause = e)
    }

    private fun toApiException(status: Int, text: String): ApiException {
        val parsed = try {
            json.decodeFromString(ApiErrorBody.serializer(), text)
        } catch (e: Exception) {
            null
        }
        val message = parsed?.message ?: text.trim().takeIf { it.isNotEmpty() && it.length < 300 } ?: "Server error (HTTP $status)"
        return ApiException(message, status, parsed?.code, parsed?.data)
    }

    /**
     * Refreshes the tokens. Concurrent callers wait for the first refresh; when the access token already
     * changed while waiting, the refresh is skipped and the caller retries with the new token.
     */
    private suspend fun refreshToken(staleAccessToken: String?): Boolean = refreshMutex.withLock {
        if (tokenStorage.getAccessToken() != staleAccessToken) return@withLock true
        val refreshToken = tokenStorage.getRefreshToken()
        if (refreshToken.isNullOrEmpty()) {
            handleRefreshFailure()
            return@withLock false
        }
        try {
            val response = send(HttpMethod.Post, "/user/refreshAccessToken", obj { put("refreshToken", refreshToken) }, emptyMap(), false)
            if (!response.status.isSuccess()) {
                handleRefreshFailure()
                return@withLock false
            }
            val parsed = json.parseToJsonElement(response.bodyAsText()).jsonObject
            val access = parsed["accessToken"]?.jsonPrimitive?.content
            if (access == null) {
                handleRefreshFailure()
                return@withLock false
            }
            val newRefresh = parsed["refreshToken"]?.jsonPrimitive?.content ?: refreshToken
            tokenStorage.storeTokens(access, newRefresh)
            true
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleRefreshFailure()
            false
        }
    }

    private fun handleRefreshFailure() {
        tokenStorage.clearTokens()
        _sessionExpired.tryEmit(Unit)
    }
}
