package app.elek.elek.common

import android.content.Context
import app.elek.elek.api.ApiService
import app.elek.elek.user.data.repository.UserRepositoryImpl
import app.elek.elek.user.domain.repository.UserRepository

interface AppContainer {
    val userRepository: UserRepository
    val apiService: ApiService
}

class DefaultAppContainer(private val context: Context) : AppContainer {

    override val userRepository: UserRepository by lazy {
        UserRepositoryImpl(context)
    }

    override val apiService: ApiService by lazy {
        ApiService(userRepository)
    }
}
