package app.elek.elek.ui.bubbles

import androidx.compose.runtime.Immutable
import java.util.Calendar
import java.util.Date

/** Extra block shown at the top of a bubble (iOS `highlightView`). */
sealed interface BubbleHighlight {
    /** The choice a commenter voted for. */
    data class Choice(val text: String) : BubbleHighlight

    /** The quoted message a chat message replies to. */
    data class Reply(val senderName: String, val content: String) : BubbleHighlight
}

/** Minimal surface the shared bubble list needs; comments and chat messages are both mapped to it (iOS `BubbleListItem`). */
@Immutable
data class BubbleItem(
    val id: String,
    val authorId: String,
    val profileImageUrl: String?,
    val displayName: String?,
    val text: String,
    val createdAt: Date,
    val highlight: BubbleHighlight? = null
)

/** Newest first, the order of the inverted list (index 0 is at the bottom of the screen). */
fun List<BubbleItem>.sortedNewestFirst(): List<BubbleItem> = sortedByDescending { it.createdAt }

private fun Date.calendar(): Calendar = Calendar.getInstance().also { it.time = this }

/** Stable id of the calendar day of this date. */
fun Date.dayKey(): Int = calendar().let { it.get(Calendar.YEAR) * 400 + it.get(Calendar.DAY_OF_YEAR) }

private fun BubbleItem.sameDayAs(other: BubbleItem) = createdAt.dayKey() == other.createdAt.dayKey()

/** A date header goes above the oldest item of every day. [items] must be sorted newest first. */
fun shouldShowDateHeader(index: Int, items: List<BubbleItem>): Boolean {
    if (index >= items.size) return false
    if (index == items.size - 1) return true
    return !items[index].sameDayAs(items[index + 1])
}

/** Avatar and tail go on the newest item of a run by the same author on the same day. */
fun shouldShowAvatarAndTail(index: Int, items: List<BubbleItem>): Boolean {
    if (index >= items.size || index == 0) return true
    val current = items[index]
    val newer = items[index - 1]
    return current.authorId != newer.authorId || !current.sameDayAs(newer)
}

/** Choice highlight goes on the oldest item of a run by the same author on the same day. */
fun shouldShowChoice(index: Int, items: List<BubbleItem>): Boolean {
    if (index >= items.size || index == items.size - 1) return true
    val current = items[index]
    val older = items[index + 1]
    return current.authorId != older.authorId || !current.sameDayAs(older)
}

fun dateHeaderKey(item: BubbleItem): String = "header:${item.createdAt.dayKey()}"

/**
 * The item whose day should float over the list: the oldest visible item, unless the real header of
 * that day is itself visible. [visibleKeys] are the lazy item keys currently on screen.
 */
fun floatingHeaderItem(items: List<BubbleItem>, visibleKeys: Collection<Any>): BubbleItem? {
    val visibleIds = visibleKeys.toSet()
    val top = items.lastOrNull { it.id in visibleIds } ?: return null
    return if (dateHeaderKey(top) in visibleIds) null else top
}
