package app.elek.elek.user.dto

import kotlinx.serialization.Serializable

@Serializable
data class UpdateCategoriesDto(
    val categories: List<Category>
)
