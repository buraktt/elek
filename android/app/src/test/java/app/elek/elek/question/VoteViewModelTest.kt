package app.elek.elek.question

import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.BadgeErrorData
import app.elek.elek.data.Choice
import app.elek.elek.data.Question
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
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class VoteViewModelTest {
    private val api = mockk<ApiService>()
    private val question = Question("q", "text", "c", choices = listOf(Choice("a", "A"), Choice("b", "B")))

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun `starts with the requested question for voting`() {
        coEvery { api.getQuestionForVote("q") } returns question
        val vm = VoteViewModel(api)

        vm.start("q")

        assertEquals(question, vm.state.value.question)
        assertFalse(vm.state.value.isLoading)
    }

    @Test
    fun `skip loads the next question and clears the selection`() {
        coEvery { api.getNextQuestion() } returns question
        val vm = VoteViewModel(api)
        vm.start(null)
        vm.select("a")

        vm.skip()

        assertNull(vm.state.value.selectedChoiceId)
        coVerify(exactly = 2) { api.getNextQuestion() }
    }

    @Test
    fun `badge requirements are kept as badge error`() {
        val data = BadgeErrorData(mustHave = listOf("kurtlu"))
        coEvery { api.getNextQuestion() } throws ApiException("badges", 403, "BADGE_NOT_SATISFIED", data)
        val vm = VoteViewModel(api)

        vm.start(null)

        assertEquals(data, vm.state.value.badgeError)
        assertNull(vm.state.value.errorMessage)
    }

    @Test
    fun `submit needs a selection and reports the voted question`() {
        coEvery { api.getNextQuestion() } returns question
        coEvery { api.saveVote("q", "b") } returns Unit
        val vm = VoteViewModel(api)
        vm.start(null)
        var voted: String? = null

        vm.submit { voted = it }
        assertNull(voted)

        vm.select("b")
        vm.submit { voted = it }
        assertEquals("q", voted)
    }

    @Test
    fun `submit failure shows the message`() {
        coEvery { api.getNextQuestion() } returns question
        coEvery { api.saveVote("q", "a") } throws ApiException("already voted")
        val vm = VoteViewModel(api)
        vm.start(null)
        vm.select("a")

        vm.submit { }

        assertEquals("already voted", vm.state.value.errorMessage)
        assertFalse(vm.state.value.isSubmitting)
    }
}
