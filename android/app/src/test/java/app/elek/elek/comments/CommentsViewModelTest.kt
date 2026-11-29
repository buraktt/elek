package app.elek.elek.comments

import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.Choice
import app.elek.elek.data.Comment
import app.elek.elek.data.Question
import app.elek.elek.data.ReactionResponse
import app.elek.elek.ui.bubbles.BubbleHighlight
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
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class CommentsViewModelTest {
    private val api = mockk<ApiService>()
    private val question = Question(id = "q1", text = "soru", category = "music", choices = listOf(Choice("c1", "evet", 1)))

    @Before
    fun setUp() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun tearDown() = Dispatchers.resetMain()

    private fun comment(id: String, createdAt: String = "2025-07-22T06:00:00.000Z", choice: String? = "c1") = Comment(id = id, type = "question", parent = "q1", text = "text $id", createdBy = "u1", createdAt = createdAt, name = "ali", choice = choice)

    @Test
    fun loadsQuestionThenComments() {
        coEvery { api.getQuestion("q1") } returns question
        coEvery { api.getComments("question", "q1", null) } returns listOf(comment("a"))

        val state = CommentsViewModel(api, "question", "q1").state.value

        assertEquals(question, state.question)
        assertEquals(listOf("a"), state.comments.map { it.id })
        assertFalse(state.canLoadMore)
        assertFalse(state.isLoading)
    }

    @Test
    fun notVotedErrorHidesComments() {
        coEvery { api.getQuestion("q1") } throws ApiException("nope", 403, "NOT_VOTED")

        val state = CommentsViewModel(api, "question", "q1").state.value

        assertTrue(state.isNotVoted)
        assertTrue(state.comments.isEmpty())
        coVerify(exactly = 0) { api.getComments(any(), any(), any()) }
    }

    @Test
    fun otherQuestionErrorKeepsMessage() {
        coEvery { api.getQuestion("q1") } throws ApiException("kaput", 500)

        val state = CommentsViewModel(api, "question", "q1").state.value

        assertEquals(CommentsLoadError.Failure("kaput"), state.loadError)
        assertEquals("kaput", state.errorMessage)
    }

    @Test
    fun loadMoreUsesOldestCommentAsCursorAndStopsOnShortPage() {
        val page = (1..20).map { comment("c$it", "2025-07-22T06:%02d:00.000Z".format(it)) }
        coEvery { api.getQuestion("q1") } returns question
        coEvery { api.getComments("question", "q1", null) } returns page
        coEvery { api.getComments("question", "q1", "c1") } returns listOf(comment("old", "2025-07-01T06:00:00.000Z"))
        val viewModel = CommentsViewModel(api, "question", "q1")
        assertTrue(viewModel.state.value.canLoadMore)

        viewModel.loadComments()

        assertEquals(21, viewModel.state.value.comments.size)
        assertFalse(viewModel.state.value.canLoadMore)
    }

    @Test
    fun sendCommentInsertsAtFrontAndClearsText() {
        coEvery { api.getQuestion("q1") } returns question
        coEvery { api.getComments("question", "q1", null) } returns listOf(comment("a"))
        coEvery { api.createComment("question", "q1", "merhaba") } returns comment("new")
        val viewModel = CommentsViewModel(api, "question", "q1")

        viewModel.onTextChange("merhaba")
        viewModel.sendComment()

        assertEquals(listOf("new", "a"), viewModel.state.value.comments.map { it.id })
        assertEquals("", viewModel.state.value.newCommentText)
    }

    @Test
    fun blankCommentIsNotSent() {
        coEvery { api.getQuestion("q1") } returns question
        coEvery { api.getComments("question", "q1", null) } returns emptyList()
        val viewModel = CommentsViewModel(api, "question", "q1")

        viewModel.onTextChange("   ")
        viewModel.sendComment()

        coVerify(exactly = 0) { api.createComment(any(), any(), any()) }
    }

    @Test
    fun reactionUpdatesCounters() {
        val target = comment("a")
        coEvery { api.getQuestion("q1") } returns question
        coEvery { api.getComments("question", "q1", null) } returns listOf(target)
        coEvery { api.createReaction("comment", "a", "like") } returns ReactionResponse("a", 3, 1)
        val viewModel = CommentsViewModel(api, "question", "q1")

        viewModel.react(target, "like")

        assertEquals(3, viewModel.state.value.comments.single().likes)
        assertEquals(1, viewModel.state.value.comments.single().dislikes)
    }

    @Test
    fun bubbleItemsCarryChoiceTextOfQuestions() {
        val items = listOf(comment("a"), comment("b", choice = null)).toBubbleItems("question", question)

        assertEquals(BubbleHighlight.Choice("evet"), items[0].highlight)
        assertEquals(null, items[1].highlight)
        assertEquals("ali", items[0].displayName)
    }
}
