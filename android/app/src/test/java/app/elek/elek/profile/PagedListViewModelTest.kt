package app.elek.elek.profile

import app.elek.elek.data.ApiService
import app.elek.elek.data.BlockedUser
import app.elek.elek.data.FollowedUser
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.mockk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PagedListViewModelTest {
    private val api = mockk<ApiService>()

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private fun followed(id: String) = FollowedUser(id = id, userId = "user-$id", name = id, age = 20)

    private fun blocked(id: String) = BlockedUser(id = id, blockedUserId = "user-$id", name = id)

    @Test
    fun firstPageLoadsOnInit() = runTest {
        coEvery { api.getFollowingUsers(null, null) } returns listOf(followed("a"), followed("b"))

        val vm = FollowingViewModel(api)

        assertEquals(listOf("a", "b"), vm.state.value.items.map { it.id })
        assertTrue(vm.state.value.hasLoaded)
    }

    @Test
    fun reachingTheLastItemLoadsOlderPageAndEmptyPageStopsPaging() = runTest {
        coEvery { api.getFollowingUsers(null, null) } returns listOf(followed("a"), followed("b"))
        coEvery { api.getFollowingUsers("b", null) } returns listOf(followed("c"))
        coEvery { api.getFollowingUsers("c", null) } returns emptyList()
        val vm = FollowingViewModel(api)

        vm.loadMore("a")
        coVerify(exactly = 0) { api.getFollowingUsers("a", null) }
        vm.loadMore("b")
        vm.loadMore("c")
        vm.loadMore("c")

        assertEquals(listOf("a", "b", "c"), vm.state.value.items.map { it.id })
        coVerify(exactly = 1) { api.getFollowingUsers("c", null) }
    }

    @Test
    fun refreshPrependsItemsNewerThanTheFirstOne() = runTest {
        coEvery { api.getFollowingUsers(null, null) } returns listOf(followed("b"))
        coEvery { api.getFollowingUsers(null, "b") } returns listOf(followed("a"))
        val vm = FollowingViewModel(api)

        vm.refresh()

        assertEquals(listOf("a", "b"), vm.state.value.items.map { it.id })
        assertFalse(vm.state.value.isRefreshing)
    }

    @Test
    fun unfollowRemovesTheUserOnlyOnSuccess() = runTest {
        coEvery { api.getFollowingUsers(null, null) } returns listOf(followed("a"), followed("b"))
        coEvery { api.unfollow("user", "user-a") } throws IllegalStateException("offline")
        coEvery { api.unfollow("user", "user-b") } returns Unit
        val vm = FollowingViewModel(api)

        vm.unfollow("user-a")
        assertEquals(2, vm.state.value.items.size)
        vm.unfollow("user-b")

        assertEquals(listOf("a"), vm.state.value.items.map { it.id })
    }

    @Test
    fun unblockUsesBlockedUserIdAndRemovesTheRow() = runTest {
        coEvery { api.getBlockedUsers(null, null) } returns listOf(blocked("a"), blocked("b"))
        coEvery { api.unblockUser("user-a") } returns Unit
        val vm = BlockedUsersViewModel(api)

        vm.unblock(blocked("a"))

        assertEquals(listOf("b"), vm.state.value.items.map { it.id })
    }

    @Test
    fun initialFailureIsExposedAndRetryLoads() = runTest {
        coEvery { api.getFollowingUsers(null, null) } throws IllegalStateException("offline") andThen listOf(followed("a"))
        val vm = FollowingViewModel(api)

        assertEquals("offline", vm.state.value.errorMessage)
        vm.retry()

        assertEquals(listOf("a"), vm.state.value.items.map { it.id })
        assertEquals(null, vm.state.value.errorMessage)
    }
}
