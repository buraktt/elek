package app.elek.elek.user.dto

import kotlinx.serialization.Serializable

@Serializable
data class User(
    val id: String,
    val email: String,
    val name: String,
    val birthdate: String,
    val orientation: String,
    val categories: List<Category>
)
