package app.elek.elek

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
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
import app.elek.elek.auth.dataStore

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
    NavHost(navController = navController, startDestination = "login") {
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
            val context = LocalContext.current
            val passwordViewModel: PasswordViewModel = viewModel(
                factory = object : ViewModelProvider.Factory {
                    override fun <T : ViewModel> create(modelClass: Class<T>): T {
                        return PasswordViewModel(context.dataStore) as T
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
            // TODO: Implement the home screen
        }
    }
}
