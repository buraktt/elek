package app.elek.elek.ui.bubbles

import java.util.Calendar
import java.util.Date
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BubbleItemTest {
    private fun date(day: Int, hour: Int): Date = Calendar.getInstance().also {
        it.clear()
        it.set(2025, Calendar.JULY, day, hour, 0)
    }.time

    private fun item(id: String, author: String, day: Int, hour: Int) = BubbleItem(id, author, null, null, "text $id", date(day, hour))

    // newest first: a (day 2, bob), b (day 2, alice), c (day 2, alice), d (day 1, alice)
    private val items = listOf(item("a", "bob", 2, 12), item("b", "alice", 2, 11), item("c", "alice", 2, 10), item("d", "alice", 1, 9))

    @Test
    fun sortsNewestFirst() {
        val shuffled = listOf(items[2], items[0], items[3], items[1])
        assertEquals(listOf("a", "b", "c", "d"), shuffled.sortedNewestFirst().map { it.id })
    }

    @Test
    fun dateHeaderGoesOnOldestItemOfEachDay() {
        assertEquals(listOf(false, false, true, true), items.indices.map { shouldShowDateHeader(it, items) })
    }

    @Test
    fun avatarGoesOnNewestItemOfARun() {
        assertEquals(listOf(true, true, false, true), items.indices.map { shouldShowAvatarAndTail(it, items) })
    }

    @Test
    fun choiceGoesOnOldestItemOfARun() {
        assertEquals(listOf(true, false, true, true), items.indices.map { shouldShowChoice(it, items) })
    }

    @Test
    fun floatingHeaderShowsDayOfTopItemWhenItsHeaderIsOffscreen() {
        assertEquals("b", floatingHeaderItem(items, listOf("a", "b"))?.id)
    }

    @Test
    fun floatingHeaderHiddenWhenRealHeaderIsVisible() {
        assertNull(floatingHeaderItem(items, listOf("a", "b", "c", dateHeaderKey(items[2]))))
    }

    @Test
    fun floatingHeaderIgnoresListWithoutVisibleItems() {
        assertNull(floatingHeaderItem(items, listOf("loading")))
    }

    @Test
    fun headerKeysIdentifyTheDay() {
        assertEquals(dateHeaderKey(items[0]), dateHeaderKey(items[2]))
        assertNotEquals(dateHeaderKey(items[0]), dateHeaderKey(items[3]))
    }
}
