package app.elek.elek.bottom_nav

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.api.ApiService
import app.elek.elek.user.domain.repository.UserRepository
import app.elek.elek.user.dto.Category
import app.elek.elek.user.dto.UpdateCategoriesDto
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

class CategoriesViewModel(
    private val userRepository: UserRepository,
    private val apiService: ApiService
) : ViewModel() {

    private val _allCategories = MutableStateFlow<List<Category>>(emptyList())
    val allCategories = _allCategories.asStateFlow()

    private val _userCategories = MutableStateFlow<List<Category>>(emptyList())
    val userCategories = _userCategories.asStateFlow()

    init {
        loadData()
    }

    private fun loadData() {
        viewModelScope.launch {
            val user = userRepository.getUser()
            _userCategories.value = user?.categories ?: emptyList()

            val all = apiService.listCategories()
            _allCategories.value = all.map { category ->
                category.copy(isActive = _userCategories.value.any { it.id == category.id })
            }
        }
    }

    fun onCategorySelected(category: Category, isSelected: Boolean) {
        val updatedCategories = _allCategories.value.map {
            if (it.id == category.id) {
                it.copy(isActive = isSelected)
            } else {
                it
            }
        }
        _allCategories.value = updatedCategories
    }

    fun onSaveClick() {
        viewModelScope.launch {
            val updatedCategories = _allCategories.value.map {
                it.copy(isActive = it.isActive ?: false)
            }
            userRepository.updateCategories(UpdateCategoriesDto(updatedCategories))
            loadData()
        }
    }
}
