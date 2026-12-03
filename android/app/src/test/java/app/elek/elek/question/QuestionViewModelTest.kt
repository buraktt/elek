package app.elek.elek.question

import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.NavigationState
import app.elek.elek.data.Question
import app.elek.elek.data.ReactionResponse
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
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class QuestionViewModelTest {
    private val api = mockk<ApiService>()
    private val navigationState = NavigationState()

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private fun question(id: String, isFollowing: Boolean? = false) = Question(id = id, text = "text $id", category = "c", isFollowing = isFollowing, likes = 1, dislikes = 2)

    @Test
    fun `loads the last question when nothing is requested`() {
        coEvery { api.getLastQuestion() } returns question("last")
        val vm = QuestionViewModel(api, navigationState, embeddedInTab = true)

        vm.onAppear(null)

        assertEquals("last", vm.state.value.question?.id)
        assertFalse(vm.state.value.hasLoadError)
    }

    @Test
    fun `voted question id wins and is cleared after loading`() {
        coEvery { api.getQuestion("voted") } returns question("voted")
        val vm = QuestionViewModel(api, navigationState, embeddedInTab = true)
        navigationState.setVotedQuestionId("voted")

        assertEquals("voted", vm.state.value.question?.id)
        assertNull(navigationState.votedQuestionId.value)
    }

    @Test
    fun `reload keeps the question shown before`() {
        coEvery { api.getLastQuestion() } returns question("last")
        coEvery { api.getQuestion("last") } returns question("last")
        val vm = QuestionViewModel(api, navigationState, embeddedInTab = true)
        vm.onAppear(null)

        vm.onAppear(null)

        coVerify(exactly = 1) { api.getLastQuestion() }
        coVerify(exactly = 1) { api.getQuestion("last") }
    }

    @Test
    fun `not voted error offers to answer the requested question`() {
        coEvery { api.getQuestion("q1") } throws ApiException("nope", statusCode = 403, code = "NOT_VOTED")
        val vm = QuestionViewModel(api, navigationState, embeddedInTab = false)

        vm.onAppear("q1")

        val state = vm.state.value
        assertTrue(state.isNotVoted)
        assertEquals("q1", state.notVotedQuestionId)
        assertNull(state.loadError)
    }

    @Test
    fun `other errors show the server message`() {
        coEvery { api.getLastQuestion() } throws ApiException("boom", statusCode = 500)
        val vm = QuestionViewModel(api, navigationState, embeddedInTab = true)

        vm.onAppear(null)

        assertEquals("boom", vm.state.value.loadError)
        assertFalse(vm.state.value.isNotVoted)
    }

    @Test
    fun `pushed screen ignores the voted question id`() {
        coEvery { api.getQuestion("pushed") } returns question("pushed")
        navigationState.setVotedQuestionId("other")
        val vm = QuestionViewModel(api, navigationState, embeddedInTab = false)

        vm.onAppear("pushed")

        assertEquals("pushed", vm.state.value.question?.id)
        assertEquals("other", navigationState.votedQuestionId.value)
    }

    @Test
    fun `like updates counts and reaction`() {
        coEvery { api.getLastQuestion() } returns question("q")
        coEvery { api.createReaction("question", "q", "like") } returns ReactionResponse("q", likes = 5, dislikes = 0)
        val vm = QuestionViewModel(api, navigationState, embeddedInTab = true)
        vm.onAppear(null)

        vm.like()

        val loaded = vm.state.value.question
        assertEquals(5, loaded?.likes)
        assertEquals(0, loaded?.dislikes)
        assertEquals("like", loaded?.reaction)
    }

    @Test
    fun `follow toggles and failures are reported once`() {
        coEvery { api.getLastQuestion() } returns question("q", isFollowing = false)
        coEvery { api.follow("question", "q") } returns Unit
        val vm = QuestionViewModel(api, navigationState, embeddedInTab = true)
        vm.onAppear(null)

        vm.toggleFollow()
        assertEquals(true, vm.state.value.question?.isFollowing)

        coEvery { api.unfollow("question", "q") } throws ApiException("fail")
        vm.toggleFollow()
        assertEquals(true, vm.state.value.question?.isFollowing)
        assertEquals("fail", vm.state.value.actionError)
        vm.consumeActionError()
        assertNull(vm.state.value.actionError)
    }
}
