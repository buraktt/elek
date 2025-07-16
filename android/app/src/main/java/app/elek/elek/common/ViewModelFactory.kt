package app.elek.elek.common

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import app.elek.elek.api.ApiService
import app.elek.elek.bottom_nav.CategoriesViewModel
import app.elek.elek.user.domain.repository.UserRepository

class ViewModelFactory(
    private val userRepository: UserRepository,
    private val apiService: ApiService
) : ViewModelProvider.Factory {
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        return when {
            modelClass.isAssignableFrom(CategoriesViewModel::class.java) -> {
                CategoriesViewModel(userRepository, apiService) as T
            }
            else -> throw IllegalArgumentException("Unknown ViewModel class")
        }
    }
}
