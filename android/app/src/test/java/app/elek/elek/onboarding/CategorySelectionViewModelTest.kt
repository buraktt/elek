package app.elek.elek.onboarding

import app.elek.elek.data.ApiService
import app.elek.elek.data.Category
import app.elek.elek.data.CategoryStore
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
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class CategorySelectionViewModelTest {
    private val api = mockk<ApiService>()
    private val userStore = mockk<UserStore>(relaxed = true)
    private val categoryStore = mockk<CategoryStore>(relaxed = true)
    private val categories = MutableStateFlow(listOf(Category("a", "A"), Category("b", "B"), Category("c", "C")))
    private val user = MutableStateFlow<User?>(User(id = "1", name = "Ali", categories = emptyList()))

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
        every { categoryStore.categories } returns categories
        every { categoryStore.isLoading } returns MutableStateFlow(false)
        every { categoryStore.errorMessage } returns MutableStateFlow(null)
        every { userStore.user } returns user
    }

    @After
    fun tearDown() = Dispatchers.resetMain()

    @Test
    fun selectsAllCategoriesWhenUserHasNone() {
        val vm = CategorySelectionViewModel(api, userStore, categoryStore, true)
        assertEquals(setOf("a", "b", "c"), vm.state.value.selectedIds)
    }

    @Test
    fun usesUserCategoriesWhenPresent() {
        user.value = User(id = "1", name = "Ali", categories = listOf("b"))
        val vm = CategorySelectionViewModel(api, userStore, categoryStore, false)
        assertEquals(setOf("b"), vm.state.value.selectedIds)
    }

    @Test
    fun submitSendsSelectionInCategoryOrderAndRefreshesUser() {
        coEvery { api.updateCategories(any(), any()) } returns listOf("a", "c")
        val vm = CategorySelectionViewModel(api, userStore, categoryStore, true)
        vm.toggle("b", false)
        vm.submit()
        coVerify { api.updateCategories(listOf("a", "c"), true) }
        verify { userStore.setUser(match { it.categories == listOf("a", "c") }) }
        coVerify { userStore.refresh() }
    }
}
