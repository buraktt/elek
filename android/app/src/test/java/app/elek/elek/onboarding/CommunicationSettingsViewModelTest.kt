package app.elek.elek.onboarding

import app.elek.elek.data.ApiException
import app.elek.elek.data.ApiService
import app.elek.elek.data.User
import app.elek.elek.data.UserStore
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class CommunicationSettingsViewModelTest {
    private val api = mockk<ApiService>()
    private val userStore = mockk<UserStore>(relaxed = true)
    private val user = MutableStateFlow<User?>(
        User(id = "1", name = "Ali", chatThreshold = 70, notifyOnPublish = false, notifyOnFollow = true, notifyOnReply = false)
    )

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
        every { userStore.user } returns user
    }

    @After
    fun tearDown() = Dispatchers.resetMain()

    @Test
    fun loadsValuesFromUser() {
        val state = CommunicationSettingsViewModel(api, userStore, true).state.value
        assertEquals(70, state.chatThreshold)
        assertFalse(state.notifyOnPublish)
        assertTrue(state.notifyOnFollow)
    }

    @Test
    fun savePostsSettingsAndStoresUser() {
        val updated = User(id = "1", name = "Ali", chatThreshold = 20)
        coEvery { api.updateCommunicationSettings(any(), any(), any(), any(), any()) } returns updated
        val vm = CommunicationSettingsViewModel(api, userStore, true)
        vm.setChatThreshold(20)
        vm.save(hasNotificationPermission = true)
        coVerify { api.updateCommunicationSettings(20, false, true, false, true) }
        verify { userStore.setUser(updated) }
    }

    @Test
    fun saveWithoutPermissionSwitchesNotificationsOffAndSkipsRequest() {
        val vm = CommunicationSettingsViewModel(api, userStore, false)
        vm.save(hasNotificationPermission = false)
        assertTrue(vm.state.value.permissionDenied)
        assertFalse(vm.state.value.anyNotificationOn)
        coVerify(exactly = 0) { api.updateCommunicationSettings(any(), any(), any(), any(), any()) }
    }

    @Test
    fun saveFailureShowsError() {
        coEvery { api.updateCommunicationSettings(any(), any(), any(), any(), any()) } throws ApiException("nope", 500)
        val vm = CommunicationSettingsViewModel(api, userStore, true)
        vm.save(hasNotificationPermission = true)
        assertNotNull(vm.state.value.errorMessage)
        assertFalse(vm.state.value.isSaving)
    }

    @Test
    fun enablingNotificationClearsDeniedHint() {
        val vm = CommunicationSettingsViewModel(api, userStore, true)
        vm.onPermissionDenied()
        vm.setNotification(NotificationToggle.Publish, true)
        assertFalse(vm.state.value.permissionDenied)
        assertTrue(vm.state.value.notifyOnPublish)
    }
}
