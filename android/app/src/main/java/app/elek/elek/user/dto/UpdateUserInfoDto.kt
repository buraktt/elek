package app.elek.elek.user.dto

import kotlinx.serialization.Serializable

@Serializable
data class UpdateUserInfoBody(
    val name: String,
    val birthdate: String,
    val orientation: String
)
