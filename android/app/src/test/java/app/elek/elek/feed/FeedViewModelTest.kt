package app.elek.elek.feed

import app.elek.elek.data.ApiService
import app.elek.elek.data.FeedItem
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.mockk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class FeedViewModelTest {
    private val api = mockk<ApiService>()

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private fun item(id: String) = FeedItem(id = id, type = "vote", createdAt = "2024-01-01T00:00:00.000Z")

    private fun ids(vm: FeedViewModel) = vm.state.value.items.map { it.id }

    @Test
    fun `first appearance loads the first page and does not poll`() {
        coEvery { api.getFeed(null, null) } returns listOf(item("3"), item("2"))
        val vm = FeedViewModel(api)

        vm.onAppear()

        assertEquals(listOf("3", "2"), ids(vm))
        coVerify(exactly = 0) { api.getFeedCount(any()) }
    }

    @Test
    fun `later appearances poll the new items count`() {
        coEvery { api.getFeed(null, null) } returns listOf(item("3"))
        coEvery { api.getFeedCount("3") } returns 4
        val vm = FeedViewModel(api)
        vm.onAppear()

        vm.onAppear()

        assertEquals(4, vm.state.value.newItemsCount)
    }

    @Test
    fun `load more appends the older page until it is empty`() {
        coEvery { api.getFeed(null, null) } returns listOf(item("3"))
        coEvery { api.getFeed("3", null) } returns listOf(item("2"))
        coEvery { api.getFeed("2", null) } returns emptyList()
        val vm = FeedViewModel(api)
        vm.onAppear()

        vm.loadMore()
        vm.loadMore()
        vm.loadMore()

        assertEquals(listOf("3", "2"), ids(vm))
        coVerify(exactly = 1) { api.getFeed("2", null) }
    }

    @Test
    fun `refresh puts new items on top with a separator and resets the count`() {
        coEvery { api.getFeed(null, null) } returns listOf(item("3"))
        coEvery { api.getFeedCount("3") } returns 2
        coEvery { api.getFeed(null, "3") } returns listOf(item("4"), item("5"))
        val vm = FeedViewModel(api)
        vm.onAppear()
        vm.onAppear()

        vm.refresh()

        assertEquals(listOf("5", "4", "3"), ids(vm))
        assertEquals("4", vm.state.value.separatorId)
        assertEquals(0, vm.state.value.newItemsCount)
        assertEquals(1, vm.state.value.scrollToTopTick)
    }

    @Test
    fun `refresh without news keeps the list and clears the separator`() {
        coEvery { api.getFeed(null, null) } returns listOf(item("3"))
        coEvery { api.getFeed(null, "3") } returns emptyList()
        val vm = FeedViewModel(api)
        vm.onAppear()

        vm.refresh()

        assertEquals(listOf("3"), ids(vm))
        assertNull(vm.state.value.separatorId)
        assertEquals(0, vm.state.value.scrollToTopTick)
    }

    @Test
    fun `an empty first page does not stop the next appearance from loading`() {
        coEvery { api.getFeed(null, null) } returnsMany listOf(emptyList(), listOf(item("3")))
        val vm = FeedViewModel(api)

        vm.onAppear()
        assertEquals(emptyList<String>(), ids(vm))

        vm.onAppear()
        assertEquals(listOf("3"), ids(vm))
    }
}
