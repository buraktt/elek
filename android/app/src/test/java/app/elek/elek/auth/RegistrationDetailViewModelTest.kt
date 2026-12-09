package app.elek.elek.auth

import app.elek.elek.R
import app.elek.elek.data.ApiService
import app.elek.elek.data.User
import app.elek.elek.data.UserStore
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.util.Calendar
import java.util.TimeZone
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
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
class RegistrationDetailViewModelTest {
    private val api = mockk<ApiService>()
    private val userStore = mockk<UserStore>(relaxed = true)
    private val now = Calendar.getInstance().apply { set(2024, Calendar.JUNE, 15, 10, 0, 0) }.timeInMillis

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
        every { userStore.user } returns MutableStateFlow(null)
    }

    @After
    fun tearDown() = Dispatchers.resetMain()

    private fun utcMidnight(year: Int, month: Int, day: Int): Long = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
        clear()
        set(year, month, day)
    }.timeInMillis

    private fun viewModel() = RegistrationDetailViewModel(api, userStore) { now }

    @Test
    fun formIsInvalidInitially() {
        assertFalse(viewModel().state.value.isFormValid)
    }

    @Test
    fun nameStartsAsTheProviderName() {
        every { userStore.user } returns MutableStateFlow(User(id = "1", name = "Anna Example", state = "register"))
        val state = viewModel().state.value
        assertEquals("Anna Example", state.name)
        assertEquals(null, state.errorMessage)
        assertFalse(state.isFormValid)
    }

    @Test
    fun underageBirthdayIsRejected() {
        val vm = viewModel()
        vm.onNameChange("Ali")
        vm.onBirthdayPicked(utcMidnight(2010, Calendar.JANUARY, 1))
        assertEquals(UiMessage.Res(R.string.registration_detail_too_young), vm.state.value.errorMessage)
        assertFalse(vm.state.value.isFormValid)
    }

    @Test
    fun futureBirthdayIsRejected() {
        val vm = viewModel()
        vm.onNameChange("Ali")
        vm.onBirthdayPicked(utcMidnight(2025, Calendar.JANUARY, 1))
        assertEquals(UiMessage.Res(R.string.registration_detail_birthday_future), vm.state.value.errorMessage)
    }

    @Test
    fun blankNameIsRejected() {
        val vm = viewModel()
        vm.onNameChange("   ")
        assertEquals(UiMessage.Res(R.string.registration_detail_name_required), vm.state.value.errorMessage)
    }

    @Test
    fun eighteenthBirthdayTodayIsAccepted() {
        val vm = viewModel()
        vm.onNameChange("Ali")
        vm.onBirthdayPicked(utcMidnight(2006, Calendar.JUNE, 15))
        assertTrue(vm.state.value.isFormValid)
    }

    @Test
    fun submitSendsTrimmedNameAndStoresUser() {
        val info = slot<Map<String, String>>()
        val user = User(id = "1", name = "Ali", state = "categories")
        coEvery { api.updateUserInfo(capture(info)) } returns user
        val vm = viewModel()
        vm.onNameChange("  Ali ")
        vm.onBirthdayPicked(utcMidnight(1990, Calendar.MARCH, 5))
        vm.submit()
        assertEquals("Ali", info.captured["name"])
        assertTrue(info.captured.getValue("birthdate").endsWith("Z"))
        verify { userStore.setUser(user) }
    }

    @Test
    fun submitDoesNothingWhenInvalid() {
        val vm = viewModel()
        vm.submit()
        coVerify(exactly = 0) { api.updateUserInfo(any()) }
    }
}
