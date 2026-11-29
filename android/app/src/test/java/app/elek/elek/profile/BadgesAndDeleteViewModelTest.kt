package app.elek.elek.profile

import app.elek.elek.data.ApiService
import app.elek.elek.data.Badge
import app.elek.elek.data.UserStore
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.coVerifyOrder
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
class BadgesAndDeleteViewModelTest {
    private val api = mockk<ApiService>()
    private val userStore = mockk<UserStore>(relaxed = true)

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun badgesAreSplitIntoExpiringAndPermanent() = runTest {
        coEvery { api.fetchBadges("u1") } returns listOf(
            Badge("kurtlu", "2030-01-01T00:00:00Z"),
            Badge("origamici"),
            Badge("x", "2031-01-01T00:00:00Z")
        )

        val state = BadgesViewModel(api, "u1").state.value

        assertEquals(listOf("kurtlu", "x"), state.expiring.map { it.badge })
        assertEquals(listOf("origamici"), state.permanent.map { it.badge })
        assertFalse(state.isLoading)
    }

    @Test
    fun badgeLoadFailureIsExposed() = runTest {
        coEvery { api.fetchBadges("u1") } throws IllegalStateException("offline")

        assertEquals("offline", BadgesViewModel(api, "u1").state.value.errorMessage)
    }

    @Test
    fun nonIsoBadgeDatesAreShownVerbatim() {
        assertEquals("soon", formatBadgeDate("soon"))
    }

    @Test
    fun deletingTheAccountClearsTheLocalSessionAndNotifies() = runTest {
        coEvery { api.deleteAccount() } returns Unit
        var loggedOut = false
        val vm = DeleteAccountViewModel(api, userStore)

        vm.setConfirmation(true)
        assertTrue(vm.state.value.showConfirmation)
        vm.deleteAccount { loggedOut = true }

        coVerifyOrder {
            api.deleteAccount()
            userStore.clearLocalSession()
        }
        assertTrue(loggedOut)
        assertFalse(vm.state.value.showConfirmation)
    }

    @Test
    fun failedDeletionShowsErrorAndKeepsTheSession() = runTest {
        coEvery { api.deleteAccount() } throws IllegalStateException("offline")
        var loggedOut = false
        val vm = DeleteAccountViewModel(api, userStore)

        vm.deleteAccount { loggedOut = true }

        assertEquals("offline", vm.state.value.errorMessage)
        assertFalse(vm.state.value.isLoading)
        assertFalse(loggedOut)
        coVerify(exactly = 0) { userStore.clearLocalSession() }
    }
}
