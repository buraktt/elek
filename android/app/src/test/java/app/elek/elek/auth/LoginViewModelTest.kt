package app.elek.elek.auth

import app.elek.elek.R
import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.AuthTokens
import app.elek.elek.data.TokenStorage
import io.mockk.coEvery
import io.mockk.mockk
import io.mockk.verify
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class LoginViewModelTest {
    private val api = mockk<ApiService>()
    private val tokens = mockk<TokenStorage>(relaxed = true)

    @Before
    fun setUp() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun tearDown() = Dispatchers.resetMain()

    private fun viewModel(clientId: String = "client") = LoginViewModel(api, tokens, clientId)

    @Test
    fun googleWithoutClientIdShowsError() {
        val vm = viewModel(clientId = "")
        vm.signInWithGoogle { error("must not be called") }
        assertEquals(UiMessage.Res(R.string.main_login_google_not_configured), vm.state.value.errorMessage)
    }

    @Test
    fun googleSignInLogsInWithIdToken() = runTest {
        coEvery { api.loginWithGoogle("id-token") } returns AuthTokens("a", "r")
        val vm = viewModel()
        vm.signInWithGoogle { "id-token" }
        vm.loggedIn.first()
        verify { tokens.storeTokens("a", "r") }
        assertFalse(vm.state.value.isLoading)
    }

    @Test
    fun googleFailureShowsServerMessage() {
        coEvery { api.loginWithGoogle(any()) } throws ApiException("bad token", 401)
        val vm = viewModel()
        vm.signInWithGoogle { "id-token" }
        assertEquals(UiMessage.Text("bad token"), vm.state.value.errorMessage)
        assertFalse(vm.state.value.isLoading)
        verify(exactly = 0) { tokens.storeTokens(any(), any()) }
    }

    @Test
    fun googleCancellationIsSilent() {
        val vm = viewModel()
        vm.signInWithGoogle { null }
        assertNull(vm.state.value.errorMessage)
        assertFalse(vm.state.value.isLoading)
    }
}
