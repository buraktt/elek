package app.elek.elek.api.dto

import kotlinx.serialization.Serializable

@Serializable
data class CreateReactionRequest(
    val type: String,
    val parent: String,
    val reaction: String
)
