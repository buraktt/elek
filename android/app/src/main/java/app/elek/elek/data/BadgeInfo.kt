package app.elek.elek.data

import androidx.annotation.DrawableRes
import app.elek.elek.R

/** Static badge catalogue (iOS `BadgeInfo`). */
data class BadgeInfo(
    val badge: String,
    @DrawableRes val image: Int,
    val type: String,
    val description: String,
    val howToGet: String
) {
    companion object {
        val all: List<BadgeInfo> = listOf(
            BadgeInfo("kurtlu", R.drawable.img_worm, "temporary", "A sample description", "You can get kurtlu by doing XYZ"),
            BadgeInfo("origamici", R.drawable.img_origami, "permanent", "A sample description", "You can get origamici by doing XYZ")
        )

        val unknown = BadgeInfo("unknown", R.drawable.img_error, "unknown", "This badge does not exist.", "N/A")

        fun forBadge(badge: String): BadgeInfo = all.firstOrNull { it.badge == badge } ?: unknown
    }
}

val Badge.info: BadgeInfo get() = BadgeInfo.forBadge(badge)
