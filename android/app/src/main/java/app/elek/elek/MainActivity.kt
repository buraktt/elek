package app.elek.elek

import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.preferencesDataStore
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import app.elek.elek.auth.LoginScreen
import app.elek.elek.auth.LoginViewModel
import app.elek.elek.auth.PasswordScreen
import app.elek.elek.auth.PasswordViewModel
import app.elek.elek.home.HomeScreen
import app.elek.elek.home.HomeViewModel
import app.elek.elek.user.data.repository.UserRepositoryImpl
import app.elek.elek.user.domain.repository.UserRepository

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "auth")

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            ElekApp()
        }
    }
}

@Composable
fun ElekApp() {
    val navController = rememberNavController()
    val context = LocalContext.current
    var startDestination by remember { mutableStateOf<String?>(null) }
    val userRepository: UserRepository = UserRepositoryImpl(context.dataStore)

    LaunchedEffect(Unit) {
        userRepository.getRefreshToken().collect { token ->
            startDestination = if (token.isNullOrEmpty()) {
                "login"
            } else {
                "home"
            }
        }
    }

    if (startDestination != null) {
        NavHost(navController = navController, startDestination = startDestination!!) {
            composable("login") {
                val loginViewModel: LoginViewModel = viewModel()
                LoginScreen(
                    viewModel = loginViewModel,
                    onEmailSubmitSuccess = { email ->
                        navController.navigate("password/$email")
                    }
                )
            }
            composable("password/{email}") { backStackEntry ->
                val passwordViewModel: PasswordViewModel = viewModel(
                    factory = object : ViewModelProvider.Factory {
                        override fun <T : ViewModel> create(modelClass: Class<T>): T {
                            return PasswordViewModel(userRepository) as T
                        }
                    }
                )
                PasswordScreen(
                    viewModel = passwordViewModel,
                    email = backStackEntry.arguments?.getString("email") ?: "",
                    onLoginSuccess = {
                        navController.navigate("home") {
                            popUpTo("login") { inclusive = true }
                        }
                    }
                )
            }
            composable("home") {
                val homeViewModel: HomeViewModel = viewModel(
                    factory = object : ViewModelProvider.Factory {
                        override fun <T : ViewModel> create(modelClass: Class<T>): T {
                            return HomeViewModel(userRepository) as T
                        }
                    }
                )
                HomeScreen(
                    viewModel = homeViewModel,
                    onLogout = {
                        navController.navigate("login") {
                            popUpTo("home") { inclusive = true }
                        }
                    }
                )
            }
        }
    }
}
