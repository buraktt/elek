package app.elek.elek

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import app.elek.elek.answer.AnswerScreen
import app.elek.elek.answer.AnswerUiState
import app.elek.elek.answer.AnswerViewModel
import app.elek.elek.auth.LoginScreen
import app.elek.elek.auth.LoginViewModel
import app.elek.elek.auth.PasswordScreen
import app.elek.elek.auth.PasswordViewModel
import app.elek.elek.bottom_nav.CategoriesScreen
import app.elek.elek.bottom_nav.CategoriesViewModel
import app.elek.elek.bottom_nav.ProfileScreen
import app.elek.elek.bottom_nav.QuestionsScreen
import app.elek.elek.bottom_nav.QuestionsViewModel
import app.elek.elek.common.ViewModelFactory
import app.elek.elek.home.HomeScreen
import app.elek.elek.home.HomeUiState
import app.elek.elek.home.HomeViewModel
import app.elek.elek.question.QuestionScreen
import app.elek.elek.question.QuestionViewModel
import app.elek.elek.ui.components.BottomNavigationBar
import app.elek.elek.user.update_info.UpdateInfoScreen
import app.elek.elek.user.update_info.UpdateInfoViewModel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking

class MainActivity : ComponentActivity() {

    private lateinit var appContainer: app.elek.elek.common.AppContainer

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        appContainer = (application as ElekApplication).container
        setContent {
            ElekApp(appContainer)
        }
    }
}

@Composable
fun ElekApp(appContainer: app.elek.elek.common.AppContainer) {
    val navController = rememberNavController()
    val userRepository = appContainer.userRepository
    val apiService = appContainer.apiService
    val viewModelFactory = ViewModelFactory(userRepository, apiService)
    val startDestination = runBlocking {
        if (userRepository.getRefreshToken().first().isNullOrEmpty()) {
            "login"
        } else {
            "main"
        }
    }

    NavHost(navController = navController, startDestination = startDestination) {
        composable("login") {
            val loginViewModel: LoginViewModel = viewModel(factory = viewModelFactory)
            LoginScreen(
                viewModel = loginViewModel,
                onEmailSubmitSuccess = { email ->
                    navController.navigate("password/$email")
                }
            )
        }
        composable("password/{email}") { backStackEntry ->
            val passwordViewModel: PasswordViewModel = viewModel(factory = viewModelFactory)
            PasswordScreen(
                viewModel = passwordViewModel,
                email = backStackEntry.arguments?.getString("email") ?: "",
                onLoginSuccess = {
                    navController.navigate("main") {
                        popUpTo("login") { inclusive = true }
                    }
                }
            )
        }
        composable("main") {
            MainScreen(
                viewModelFactory = viewModelFactory,
                navController = navController,
                onLogout = {
                    navController.navigate("login") {
                        popUpTo("main") { inclusive = true }
                    }
                }
            )
        }
        composable("update_info") {
            val updateInfoViewModel: UpdateInfoViewModel = viewModel(factory = viewModelFactory)
            UpdateInfoScreen(
                viewModel = updateInfoViewModel,
                onUpdateSuccess = {
                    navController.navigate("main") {
                        popUpTo("update_info") { inclusive = true }
                    }
                }
            )
        }
        composable("answer") {
            val answerViewModel: AnswerViewModel = viewModel(factory = viewModelFactory)
            val uiState by answerViewModel.uiState.collectAsState()

            when (val state = uiState) {
                is AnswerUiState.Loading -> {
                    Text("Loading...")
                }

                is AnswerUiState.Success -> {
                    AnswerScreen(
                        question = state.question,
                        onChoiceSelected = { answerViewModel.onChoiceSelected(it) },
                        onSubmit = { answerViewModel.onSubmit() },
                        onSkip = { answerViewModel.onSkip() },
                        onClose = { navController.popBackStack() }
                    )
                }

                is AnswerUiState.Error -> {
                    Text(state.message)
                }

                is AnswerUiState.Submitted -> {
                    LaunchedEffect(Unit) {
                        navController.navigate("question/${state.questionId}") {
                            popUpTo("answer") { inclusive = true }
                        }
                    }
                    Text("") // Placeholder while navigating
                }
            }
        }

        composable(
            route = "question/{questionId}",
            arguments = listOf(navArgument("questionId") { type = NavType.StringType })
        ) { backStackEntry ->
            val questionId = backStackEntry.arguments?.getString("questionId") ?: return@composable
            val questionViewModel: QuestionViewModel = viewModel(factory = viewModelFactory)
            QuestionScreen(viewModel = questionViewModel, questionId = questionId)
        }
    }
}

@Composable
fun MainScreen(
    viewModelFactory: ViewModelFactory,
    navController: NavHostController,
    onLogout: () -> Unit
) {
    val bottomNavController = rememberNavController()
    Scaffold(
        bottomBar = { BottomNavigationBar(navController = bottomNavController) }
    ) { innerPadding ->
        Box(modifier = Modifier.padding(innerPadding)) {
            BottomNavGraph(
                bottomNavController = bottomNavController,
                navController = navController,
                viewModelFactory = viewModelFactory,
                onLogout = onLogout
            )
        }
    }
}

@Composable
fun BottomNavGraph(
    bottomNavController: NavHostController,
    navController: NavHostController,
    viewModelFactory: ViewModelFactory,
    onLogout: () -> Unit
) {
    NavHost(navController = bottomNavController, startDestination = "home") {
        composable("home") {
            val homeViewModel: HomeViewModel = viewModel(factory = viewModelFactory)
            val state by homeViewModel.uiState.collectAsState()
            if (state is HomeUiState.Success &&
                !(state as HomeUiState.Success).user.registrationCompleted
            ) {
                LaunchedEffect(Unit) {
                    navController.navigate("update_info") {
                        popUpTo("home") { inclusive = true }
                    }
                }
            }
            HomeScreen(
                viewModel = homeViewModel,
                onLogout = onLogout,
                onAnswer = { navController.navigate("answer") }
            )
        }
        composable("categories") {
            val categoriesViewModel: CategoriesViewModel = viewModel(factory = viewModelFactory)
            CategoriesScreen(viewModel = categoriesViewModel)
        }
        composable("questions") {
            val questionsViewModel: QuestionsViewModel = viewModel(factory = viewModelFactory)
            QuestionsScreen(
                viewModel = questionsViewModel,
                onQuestionClick = { questionId ->
                    navController.navigate("question/$questionId")
                }
            )
        }
        composable("profile") {
            ProfileScreen()
        }
    }
}
