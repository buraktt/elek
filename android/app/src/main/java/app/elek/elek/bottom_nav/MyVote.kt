package app.elek.elek.bottom_nav

import kotlinx.serialization.Serializable

@Serializable
data class MyVote(
    val id: String,
    val category: String,
    val questionId: String,
    val choiceId: String?,
    val createdAt: String,
    val question: String,
    val choice: String?
)
