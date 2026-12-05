package app.elek.elek.question

import app.elek.elek.data.ApiService
import app.elek.elek.data.FollowedQuestion
import app.elek.elek.data.Vote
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
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ListViewModelsTest {
    private val api = mockk<ApiService>()

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private fun vote(id: String) = Vote(id, "q$id", "c$id", "2024-01-01T00:00:00.000Z", "question $id", "choice $id")

    private fun followed(id: String) = FollowedQuestion(id, "q$id", "text $id")

    @Test
    fun `my votes page with the last id and stop on an empty page`() {
        coEvery { api.getMyVotes(null, null) } returns listOf(vote("3"), vote("2"))
        coEvery { api.getMyVotes("2", null) } returns listOf(vote("1"))
        coEvery { api.getMyVotes("1", null) } returns emptyList()
        val vm = MyQuestionsViewModel(api)

        vm.loadIfEmpty()
        vm.loadMore()
        vm.loadMore()
        vm.loadMore()

        assertEquals(listOf("3", "2", "1"), vm.state.value.votes.map { it.id })
        coVerify(exactly = 1) { api.getMyVotes("1", null) }
    }

    @Test
    fun `my votes refresh adds only unknown votes on top`() {
        coEvery { api.getMyVotes(null, null) } returns listOf(vote("2"), vote("1"))
        val vm = MyQuestionsViewModel(api)
        vm.loadIfEmpty()
        coEvery { api.getMyVotes(null, null) } returns listOf(vote("3"), vote("2"), vote("1"))

        vm.refresh()

        assertEquals(listOf("3", "2", "1"), vm.state.value.votes.map { it.id })
        assertEquals(false, vm.state.value.isRefreshing)
    }

    @Test
    fun `followed questions refresh replaces the list`() {
        coEvery { api.getFollowedQuestions(null, null) } returns listOf(followed("2"), followed("1"))
        val vm = FollowedQuestionsViewModel(api)
        vm.loadIfEmpty()
        coEvery { api.getFollowedQuestions(null, null) } returns listOf(followed("3"))

        vm.refresh()

        assertEquals(listOf("3"), vm.state.value.questions.map { it.id })
    }

    @Test
    fun `unfollow removes the row only after the server confirmed`() {
        coEvery { api.getFollowedQuestions(null, null) } returns listOf(followed("2"), followed("1"))
        val vm = FollowedQuestionsViewModel(api)
        vm.loadIfEmpty()

        coEvery { api.unfollow("question", "q2") } throws RuntimeException("offline")
        vm.unfollow("q2")
        assertEquals(2, vm.state.value.questions.size)

        coEvery { api.unfollow("question", "q2") } returns Unit
        vm.unfollow("q2")
        assertEquals(listOf("1"), vm.state.value.questions.map { it.id })
    }
}
