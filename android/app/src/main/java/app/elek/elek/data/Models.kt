package app.elek.elek.data

import kotlinx.serialization.Serializable

// Wire models. They mirror the iOS Codable structs so both clients read the same API.
// Optional JSON fields are nullable with a null default.

@Serializable
data class User(
    val id: String,
    val name: String,
    val birthday: String? = null,
    val categories: List<String>? = null,
    /** Server-driven onboarding state: "register", "categories", "communicationPreferences" or empty. */
    val state: String? = null,
    val profileImageUrl: String? = null,
    val profileImage: String? = null,
    val isProfileImageSafe: Boolean? = null,
    val chatThreshold: Int? = null,
    val notifyOnPublish: Boolean? = null,
    val notifyOnFollow: Boolean? = null,
    val notifyOnReply: Boolean? = null
)

@Serializable
data class Category(
    val id: String,
    val label: String,
    val isActive: Boolean? = null
)

@Serializable
data class Choice(
    val id: String,
    val text: String,
    val votes: Int? = null
)

@Serializable
data class Question(
    val id: String,
    val text: String,
    val category: String,
    val choices: List<Choice> = emptyList(),
    val votes: Int? = null,
    val skips: Int? = null,
    val likes: Int? = null,
    val dislikes: Int? = null,
    /** Id of the choice the current user voted for, if any. */
    val choice: String? = null,
    /** "like", "dislike" or null. */
    val reaction: String? = null,
    val comments: Int? = null,
    val isFollowing: Boolean? = null,
    val createdBy: String? = null,
    val createdByName: String? = null,
    val createdByProfileImage: String? = null
)

@Serializable
data class Vote(
    val id: String,
    val questionId: String,
    val choiceId: String,
    val createdAt: String,
    val question: String,
    val choice: String
)

@Serializable
data class Voter(
    val id: String,
    val name: String,
    val profileImage: String? = null,
    val age: Int
)

@Serializable
data class Comment(
    val id: String,
    val type: String,
    val parent: String,
    val text: String,
    val createdBy: String,
    val likes: Int = 0,
    val dislikes: Int = 0,
    val createdAt: String,
    val comments: Int = 0,
    val name: String,
    val profileImage: String? = null,
    val choice: String? = null
)

@Serializable
data class FollowedQuestion(
    val id: String,
    val questionId: String,
    val text: String
)

@Serializable
data class FollowedUser(
    val id: String,
    val userId: String,
    val name: String,
    val profileImage: String? = null,
    val age: Int
)

@Serializable
data class BlockedUser(
    val id: String,
    val blockedUserId: String,
    val name: String,
    val profileImage: String? = null,
    val age: Int? = null
)

@Serializable
data class Profile(
    val id: String,
    val name: String,
    val age: Int,
    val profileImage: String? = null,
    val comments: Int = 0,
    val likes: Int = 0,
    val dislikes: Int = 0,
    val votes: Int = 0,
    val badges: Int = 0,
    val isFollowing: Boolean = false,
    val similarity: Double? = null,
    val chatId: String? = null
)

@Serializable
data class Similarity(val similarity: Double)

/** Returned by /user/similar. */
@Serializable
data class SimilarUser(
    val id: String,
    val name: String,
    val age: Int,
    val profileImage: String? = null
)

@Serializable
data class Badge(
    val badge: String,
    val expiresAt: String? = null
)

@Serializable
data class Participant(
    val userId: String,
    val name: String,
    val profileImage: String? = null,
    val lastViewedAt: String? = null
)

@Serializable
data class Chat(
    val id: String,
    val participants: List<Participant> = emptyList(),
    val createdAt: String,
    val updatedAt: String,
    val lastMessageId: String? = null,
    val lastMessageContent: String? = null
)

@Serializable
data class RepliedMessage(
    val id: String,
    val chatId: String,
    val senderId: String,
    val content: String,
    val createdAt: String
)

@Serializable
data class Message(
    val id: String,
    val chatId: String,
    val senderId: String,
    val content: String,
    val createdAt: String,
    val replyTo: String? = null,
    val replyToMessage: RepliedMessage? = null
)

@Serializable
data class FeedUser(
    val id: String,
    val name: String,
    val profileImage: String? = null,
    val age: Int = 0
)

@Serializable
data class FeedItemData(
    val question: String? = null,
    val choice: String? = null,
    val comment: String? = null
)

@Serializable
data class FeedItemMeta(
    val badge: String? = null,
    val followerId: String? = null
)

@Serializable
data class FeedItem(
    val id: String,
    val type: String,
    val users: List<FeedUser> = emptyList(),
    val createdAt: String,
    val question: String? = null,
    val choice: String? = null,
    val comment: String? = null,
    val data: FeedItemData? = null,
    val meta: FeedItemMeta? = null
)

@Serializable
data class ReactionResponse(
    val parent: String,
    val likes: Int,
    val dislikes: Int
)

@Serializable
data class UploadResponse(val id: String, val signedUrl: String)

@Serializable
data class UpdateProfileImageResponse(
    val profileImage: String? = null,
    val isProfileImageSafe: Boolean = true
)

@Serializable
data class AuthTokens(
    val accessToken: String,
    val refreshToken: String
)

@Serializable
data class CreateChatResponse(val id: String)

@Serializable
internal data class FeedCount(val count: Int)

@Serializable
internal data class UpdateCategoriesResponse(val categories: List<String>)

@Serializable
data class BadgeErrorData(
    val mustHave: List<String>? = null,
    val mustNotHave: List<String>? = null
)

@Serializable
internal data class ApiErrorBody(
    val message: String? = null,
    val code: String? = null,
    val data: BadgeErrorData? = null
)
