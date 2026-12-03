package app.elek.elek.profile

import app.elek.elek.data.ApiService
import app.elek.elek.data.UpdateProfileImageResponse
import app.elek.elek.data.UploadResponse
import app.elek.elek.data.User
import app.elek.elek.data.UserStore
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.coVerifyOrder
import io.mockk.every
import io.mockk.mockk
import java.util.Calendar
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class AccountViewModelTest {
    private val dispatcher = UnconfinedTestDispatcher()
    private val api = mockk<ApiService>()
    private val userFlow = MutableStateFlow<User?>(User(id = "u1", name = "ada", profileImage = "old.jpg"))
    private val userStore = mockk<UserStore>(relaxed = true)

    @Before
    fun setUp() {
        Dispatchers.setMain(dispatcher)
        every { userStore.user } returns userFlow
        every { userStore.setUser(any()) } answers { userFlow.value = firstArg() }
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private fun viewModel() = AccountViewModel(api, userStore, dispatcher)

    @Test
    fun readyImageIsUploadedInOrderAndStoredOnTheUser() = runTest {
        val jpeg = byteArrayOf(1, 2, 3)
        coEvery { api.startUpload() } returns UploadResponse("img1", "https://signed")
        coEvery { api.uploadImage("https://signed", jpeg) } returns Unit
        coEvery { api.finalizeUpload("img1") } returns UpdateProfileImageResponse("new.jpg", false)

        val vm = viewModel()
        vm.onImageSelected { ImageResult.Ready(jpeg) }

        coVerifyOrder {
            api.startUpload()
            api.uploadImage("https://signed", jpeg)
            api.finalizeUpload("img1")
        }
        assertEquals("new.jpg", userFlow.value?.profileImage)
        assertEquals(false, userFlow.value?.isProfileImageSafe)
        assertEquals(false, vm.state.value.isUploading)
    }

    @Test
    fun tooSmallImageIsReportedWithoutUpload() = runTest {
        val vm = viewModel()
        vm.onImageSelected { ImageResult.TooSmall }

        assertEquals(AccountMessage.ImageTooSmall, vm.state.value.message)
        coVerify(exactly = 0) { api.startUpload() }
        vm.consumeMessage()
        assertNull(vm.state.value.message)
    }

    @Test
    fun failedUploadKeepsTheOldPhotoAndReportsAnError() = runTest {
        coEvery { api.startUpload() } throws IllegalStateException("boom")

        val vm = viewModel()
        vm.onImageSelected { ImageResult.Ready(byteArrayOf(1)) }

        assertEquals(AccountMessage.ImageFailed, vm.state.value.message)
        assertEquals("old.jpg", userFlow.value?.profileImage)
        assertTrue(!vm.state.value.isUploading)
    }

    @Test
    fun removingThePhotoClearsItOnTheUser() = runTest {
        coEvery { api.removeProfileImage() } returns Unit

        viewModel().removePhoto()

        assertNull(userFlow.value?.profileImage)
        assertEquals(true, userFlow.value?.isProfileImageSafe)
    }

    @Test
    fun logoutLogsOutThenNotifies() = runTest {
        var done = false

        viewModel().logout { done = true }

        coVerify { userStore.logout() }
        assertTrue(done)
    }

    @Test
    fun ageCountsFullYears() {
        val now = Calendar.getInstance().apply { set(2024, Calendar.MARCH, 10, 12, 0, 0) }.time
        assertEquals(24, calculateAge("2000-03-10", now))
        assertEquals(23, calculateAge("2000-03-11", now))
        assertEquals(0, calculateAge("2024-01-01", now))
        assertNull(calculateAge("not a date", now))
    }
}
