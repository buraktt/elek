package app.elek.elek.auth

import app.elek.elek.R
import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.UpdateProfileImageResponse
import app.elek.elek.data.UploadResponse
import app.elek.elek.data.User
import app.elek.elek.data.UserStore
import app.elek.elek.profile.ImageResult
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.every
import io.mockk.mockk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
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
class ProfileSetupViewModelTest {
    private val dispatcher = UnconfinedTestDispatcher()
    private val api = mockk<ApiService>()
    private val userFlow = MutableStateFlow<User?>(User(id = "u1", name = "Ada Lovelace", state = "profile"))
    private val userStore = mockk<UserStore>(relaxed = true)

    @Before
    fun setUp() {
        Dispatchers.setMain(dispatcher)
        every { userStore.user } returns userFlow
        every { userStore.setUser(any()) } answers { userFlow.value = firstArg() }
    }

    @After
    fun tearDown() = Dispatchers.resetMain()

    private fun viewModel() = ProfileSetupViewModel(api, userStore, dispatcher)

    @Test
    fun nameIsPrefilledFromTheUser() {
        val vm = viewModel()
        assertEquals("Ada Lovelace", vm.state.value.name)
        assertTrue(vm.state.value.isFormValid)
    }

    @Test
    fun blankOrTooLongNameIsInvalid() {
        val vm = viewModel()
        vm.onNameChange("   ")
        assertFalse(vm.state.value.isFormValid)
        vm.onNameChange("x".repeat(MAX_NAME_LENGTH + 1))
        assertFalse(vm.state.value.isFormValid)
        vm.submit()
        assertEquals(UiMessage.Res(R.string.main_profile_setup_name_required), vm.state.value.errorMessage)
        coVerify(exactly = 0) { api.completeProfile(any()) }
    }

    @Test
    fun submitSendsTheTrimmedNameAndStoresTheAnsweredUser() = runTest {
        coEvery { api.completeProfile("Ada L") } returns User(id = "u1", name = "Ada L")
        val vm = viewModel()
        vm.onNameChange("  Ada L ")
        vm.submit()

        assertEquals("Ada L", userFlow.value?.name)
        assertNull(userFlow.value?.state)
        assertFalse(vm.state.value.isSaving)
    }

    @Test
    fun submitFailureShowsTheServerMessageAndKeepsTheState() = runTest {
        coEvery { api.completeProfile(any()) } throws ApiException("Invalid name", 400)
        val vm = viewModel()
        vm.submit()

        assertEquals(UiMessage.Text("Invalid name"), vm.state.value.errorMessage)
        assertEquals("profile", userFlow.value?.state)
        assertFalse(vm.state.value.isSaving)
    }

    @Test
    fun uploadedPhotoIsStoredOnTheUser() = runTest {
        val jpeg = byteArrayOf(1, 2, 3)
        coEvery { api.startUpload() } returns UploadResponse("img1", "https://signed")
        coEvery { api.uploadImage("https://signed", jpeg) } returns Unit
        coEvery { api.finalizeUpload("img1") } returns UpdateProfileImageResponse("new.jpg", true)
        val vm = viewModel()
        vm.onImageSelected { ImageResult.Ready(jpeg) }

        assertEquals("new.jpg", userFlow.value?.profileImage)
        assertFalse(vm.state.value.isUploading)
        assertNull(vm.state.value.errorMessage)
    }

    @Test
    fun tooSmallPhotoIsReportedWithoutUpload() = runTest {
        val vm = viewModel()
        vm.onImageSelected { ImageResult.TooSmall }

        assertEquals(UiMessage.Res(R.string.profile_photo_too_small), vm.state.value.errorMessage)
        coVerify(exactly = 0) { api.startUpload() }
    }

    @Test
    fun failedUploadReportsAnError() = runTest {
        coEvery { api.startUpload() } throws IllegalStateException("boom")
        val vm = viewModel()
        vm.onImageSelected { ImageResult.Ready(byteArrayOf(1)) }

        assertEquals(UiMessage.Res(R.string.profile_photo_failed), vm.state.value.errorMessage)
        assertNull(userFlow.value?.profileImage)
        assertFalse(vm.state.value.isUploading)
    }
}
