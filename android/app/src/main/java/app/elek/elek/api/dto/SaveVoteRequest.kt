package app.elek.elek.api.dto

import kotlinx.serialization.Serializable

@Serializable
data class SaveVoteRequest(
    val questionId: String,
    val categoryId: String,
    val choiceId: String? = null
)
