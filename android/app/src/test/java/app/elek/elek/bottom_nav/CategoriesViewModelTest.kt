package app.elek.elek.bottom_nav

import app.elek.elek.api.ApiService
import app.elek.elek.user.domain.repository.UserRepository
import app.elek.elek.user.dto.Category
import app.elek.elek.user.dto.UpdateCategoriesDto
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.mockk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.mockito.junit.MockitoJUnit
import org.mockito.junit.MockitoRule

@ExperimentalCoroutinesApi
class CategoriesViewModelTest {

    private lateinit var viewModel: CategoriesViewModel
    private val userRepository: UserRepository = mockk(relaxed = true)
    private val apiService: ApiService = mockk(relaxed = true)
    private val testDispatcher = StandardTestDispatcher()

    @get:Rule
    val mockitoRule: MockitoRule = MockitoJUnit.rule()

    @Before
    fun setUp() {
        Dispatchers.setMain(testDispatcher)
        coEvery { apiService.listCategories() } returns listOf(
            Category("1"),
            Category("2")
        )
        viewModel = CategoriesViewModel(userRepository, apiService)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun `onSaveClick calls updateCategories with selected categories`() = runTest {
        // Given
        val category1 = Category("1")
        val category2 = Category("2")
        viewModel.onCategorySelected(category1, true)
        viewModel.onCategorySelected(category2, false)

        // When
        viewModel.onSaveClick()
        testDispatcher.scheduler.advanceUntilIdle()

        // Then
        coVerify {
            userRepository.updateCategories(
                UpdateCategoriesDto(
                    listOf(category1.copy(isActive = true))
                )
            )
        }
    }
}
