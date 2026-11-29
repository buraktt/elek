package app.elek.elek.people

import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.SimilarUser
import io.mockk.coEvery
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
class PeopleViewModelTest {
    private val api = mockk<ApiService>()
    private val users = listOf(SimilarUser("1", "Ayşe", 30))

    @Before
    fun setUp() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun tearDown() = Dispatchers.resetMain()

    @Test
    fun loadsUsersOnInit() {
        coEvery { api.getSimilarUsers() } returns users
        val vm = PeopleViewModel(api)
        assertEquals(users, vm.state.value.users)
        assertFalse(vm.state.value.isLoading)
    }

    @Test
    fun failureShowsErrorAndRetryRecovers() {
        coEvery { api.getSimilarUsers() } throws ApiException("down", 500)
        val vm = PeopleViewModel(api)
        assertEquals("down", vm.state.value.errorMessage)
        coEvery { api.getSimilarUsers() } returns users
        vm.load()
        assertNull(vm.state.value.errorMessage)
        assertEquals(users, vm.state.value.users)
    }

    @Test
    fun refreshReplacesUsersAndStopsRefreshing() {
        coEvery { api.getSimilarUsers() } returns users
        val vm = PeopleViewModel(api)
        val updated = listOf(SimilarUser("2", "Can", 25))
        coEvery { api.getSimilarUsers() } returns updated
        vm.refresh()
        assertEquals(updated, vm.state.value.users)
        assertFalse(vm.state.value.isRefreshing)
    }
}
