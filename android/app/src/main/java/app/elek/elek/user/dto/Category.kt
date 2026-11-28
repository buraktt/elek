package app.elek.elek.user.dto

import kotlinx.serialization.Serializable

@Serializable
data class Category(
    val id: String,
    val isActive: Boolean? = false
)
