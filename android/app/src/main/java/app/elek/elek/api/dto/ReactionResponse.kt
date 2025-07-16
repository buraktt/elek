package app.elek.elek.api.dto

import kotlinx.serialization.Serializable

@Serializable
data class ReactionResponse(
    val likes: Int? = null,
    val dislikes: Int? = null,
    val reaction: String? = null
)
