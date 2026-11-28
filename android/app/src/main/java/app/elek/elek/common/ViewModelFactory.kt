package app.elek.elek.common

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import app.elek.elek.api.ApiService
import app.elek.elek.auth.LoginViewModel
import app.elek.elek.auth.PasswordViewModel
import app.elek.elek.bottom_nav.CategoriesViewModel
import app.elek.elek.home.HomeViewModel
import app.elek.elek.user.domain.repository.UserRepository
import app.elek.elek.answer.AnswerViewModel
import app.elek.elek.question.QuestionViewModel
import app.elek.elek.user.update_info.UpdateInfoViewModel

class ViewModelFactory(
    private val userRepository: UserRepository,
    private val apiService: ApiService
) : ViewModelProvider.Factory {
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        return when {
            modelClass.isAssignableFrom(CategoriesViewModel::class.java) -> {
                CategoriesViewModel(userRepository, apiService) as T
            }
            modelClass.isAssignableFrom(LoginViewModel::class.java) -> {
                LoginViewModel(apiService) as T
            }
            modelClass.isAssignableFrom(PasswordViewModel::class.java) -> {
                PasswordViewModel(userRepository, apiService) as T
            }
            modelClass.isAssignableFrom(HomeViewModel::class.java) -> {
                HomeViewModel(userRepository, apiService) as T
            }
            modelClass.isAssignableFrom(UpdateInfoViewModel::class.java) -> {
                UpdateInfoViewModel(userRepository, apiService) as T
            }
            modelClass.isAssignableFrom(AnswerViewModel::class.java) -> {
                AnswerViewModel(apiService) as T
            }
            modelClass.isAssignableFrom(QuestionViewModel::class.java) -> {
                QuestionViewModel(apiService) as T
            }
            modelClass.isAssignableFrom(app.elek.elek.bottom_nav.QuestionsViewModel::class.java) -> {
                app.elek.elek.bottom_nav.QuestionsViewModel(apiService) as T
            }
            else -> throw IllegalArgumentException("Unknown ViewModel class")
        }
    }
}
