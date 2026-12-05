package app.elek.elek.profile

import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.CreateChatResponse
import app.elek.elek.data.Profile
import app.elek.elek.data.Similarity
import app.elek.elek.data.User
import app.elek.elek.data.UserStore
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.every
import io.mockk.mockk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ProfileViewModelTest {
    private val api = mockk<ApiService>()
    private val userStore = mockk<UserStore>()
    private val profile = Profile(id = "p1", name = "ada", age = 30, votes = 4)

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
        every { userStore.user } returns MutableStateFlow(User(id = "me", name = "me"))
        coEvery { api.fetchProfile("p1") } returns profile
        coEvery { api.fetchSimilarity("p1") } returns Similarity(0.5)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private fun viewModel(userId: String = "p1") = ProfileViewModel(api, userStore, userId)

    @Test
    fun profileLoadsWithSimilarity() = runTest {
        val state = viewModel().state.value

        assertFalse(state.isLoading)
        assertEquals(0.5, state.profile?.similarity ?: 0.0, 0.0)
        assertFalse(state.isOwnProfile)
    }

    @Test
    fun similarityFailureStillShowsTheProfile() = runTest {
        coEvery { api.fetchSimilarity("p1") } throws IllegalStateException("x")

        val state = viewModel().state.value

        assertNotNull(state.profile)
        assertNull(state.profile?.similarity)
    }

    @Test
    fun missingUserIsFlaggedSeparatelyFromOtherErrors() = runTest {
        coEvery { api.fetchProfile("p1") } throws ApiException("nope", statusCode = 404, code = "USER_NOT_FOUND")
        assertTrue(viewModel().state.value.isUserNotFound)

        coEvery { api.fetchProfile("p1") } throws ApiException("server down", statusCode = 500)
        val state = viewModel().state.value
        assertFalse(state.isUserNotFound)
        assertEquals("server down", state.loadError)
    }

    @Test
    fun toggleFollowFollowsThenUnfollows() = runTest {
        coEvery { api.follow("user", "p1") } returns Unit
        coEvery { api.unfollow("user", "p1") } returns Unit
        val vm = viewModel()

        vm.toggleFollow()
        assertTrue(vm.state.value.profile?.isFollowing == true)
        vm.toggleFollow()

        assertFalse(vm.state.value.profile?.isFollowing == true)
        coVerify(exactly = 1) { api.unfollow("user", "p1") }
    }

    @Test
    fun failedFollowKeepsStateAndReportsError() = runTest {
        coEvery { api.follow("user", "p1") } throws IllegalStateException("offline")
        val vm = viewModel()

        vm.toggleFollow()

        assertFalse(vm.state.value.profile?.isFollowing == true)
        assertEquals("offline", vm.state.value.actionError)
    }

    @Test
    fun sendingAMessageCreatesTheChatAndOpensIt() = runTest {
        coEvery { api.createChat("p1", "hello") } returns CreateChatResponse("chat1")
        val vm = viewModel()

        vm.showMessageInput()
        vm.onMessageChange("  hello  ")
        vm.sendMessage()

        val state = vm.state.value
        assertEquals("chat1", state.profile?.chatId)
        assertEquals("", state.messageContent)
        assertFalse(state.showMessageInput)
        val event = vm.events.first()
        assertEquals("chat1", (event as ProfileEvent.OpenChat).chatId)
    }

    @Test
    fun blankMessagesAreNotSentAndLongOnesAreTruncated() = runTest {
        val vm = viewModel()

        vm.onMessageChange("   ")
        vm.sendMessage()
        coVerify(exactly = 0) { api.createChat(any(), any()) }

        vm.onMessageChange("a".repeat(600))
        assertEquals(500, vm.state.value.messageContent.length)
    }

    @Test
    fun ownProfileIsDetected() = runTest {
        coEvery { api.fetchProfile("me") } returns profile.copy(id = "me")
        coEvery { api.fetchSimilarity("me") } returns Similarity(1.0)

        assertTrue(viewModel("me").state.value.isOwnProfile)
    }

    @Test
    fun blockingEmitsBlockedEvent() = runTest {
        coEvery { api.blockUser("p1") } returns Unit
        val vm = viewModel()

        vm.block()

        assertTrue(vm.events.first() is ProfileEvent.Blocked)
    }
}
