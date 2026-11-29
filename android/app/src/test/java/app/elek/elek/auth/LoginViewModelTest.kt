package app.elek.elek.auth

import app.elek.elek.R
import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.AuthTokens
import app.elek.elek.data.TokenStorage
import io.mockk.coEvery
import io.mockk.coVerify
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
import org.junit.Assert.assertTrue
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
    fun emptyEmailShowsError() {
        val vm = viewModel()
        vm.submitEmail()
        assertEquals(UiMessage.Res(R.string.main_login_empty_email_error), vm.state.value.errorMessage)
        coVerify(exactly = 0) { api.registerWithEmail(any()) }
    }

    @Test
    fun registerOpensPasswordSheet() {
        coEvery { api.registerWithEmail("a@b.c") } returns Unit
        val vm = viewModel()
        vm.onEmailChange("a@b.c")
        vm.submitEmail()
        assertTrue(vm.state.value.showPasswordSheet)
        assertNull(vm.state.value.errorMessage)
    }

    @Test
    fun registerFailureShowsServerMessage() {
        coEvery { api.registerWithEmail(any()) } throws ApiException("bad email", 400)
        val vm = viewModel()
        vm.onEmailChange("x")
        vm.submitEmail()
        assertEquals(UiMessage.Text("bad email"), vm.state.value.errorMessage)
        assertFalse(vm.state.value.showPasswordSheet)
    }

    @Test
    fun passwordLoginStoresTokensAndEmitsSuccess() = runTest {
        coEvery { api.registerWithEmail(any()) } returns Unit
        coEvery { api.loginWithEmail("a@b.c", "secret") } returns AuthTokens("access", "refresh")
        val vm = viewModel()
        vm.onEmailChange("a@b.c")
        vm.submitEmail()
        vm.onPasswordChange("secret")
        vm.submitPassword()
        vm.loggedIn.first()
        verify { tokens.storeTokens("access", "refresh") }
        assertFalse(vm.state.value.showPasswordSheet)
    }

    @Test
    fun wrongPasswordKeepsSheetOpenWithError() {
        coEvery { api.registerWithEmail(any()) } returns Unit
        coEvery { api.loginWithEmail(any(), any()) } throws ApiException("wrong", 401)
        val vm = viewModel()
        vm.onEmailChange("a@b.c")
        vm.submitEmail()
        vm.submitPassword()
        assertTrue(vm.state.value.showPasswordSheet)
        assertEquals(UiMessage.Text("wrong"), vm.state.value.passwordError)
    }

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
    fun googleCancellationIsSilent() {
        val vm = viewModel()
        vm.signInWithGoogle { null }
        assertNull(vm.state.value.errorMessage)
        assertFalse(vm.state.value.isLoading)
    }
}
