package app.elek.elek.app

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalFocusManager
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import app.elek.elek.auth.LoginScreen
import app.elek.elek.auth.RegistrationDetailScreen
import app.elek.elek.chat.ChatDetailScreen
import app.elek.elek.comments.CommentsScreen
import app.elek.elek.common.AppContainer
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.common.appViewModel
import app.elek.elek.data.HomeTab
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.navigation.Routes
import app.elek.elek.onboarding.CategorySelectionScreen
import app.elek.elek.onboarding.CommunicationSettingsScreen
import app.elek.elek.profile.BadgeDetailScreen
import app.elek.elek.profile.BadgesScreen
import app.elek.elek.profile.BlockedUsersScreen
import app.elek.elek.profile.DeleteAccountScreen
import app.elek.elek.profile.FollowingScreen
import app.elek.elek.profile.ProfileScreen
import app.elek.elek.question.FollowedQuestionsScreen
import app.elek.elek.question.QuestionScreen
import app.elek.elek.question.VotersScreen
import app.elek.elek.splash.ApiDownScreen
import app.elek.elek.splash.SplashScreen
import app.elek.elek.ui.components.LoadingView
import app.elek.elek.ui.theme.ElekTheme
import app.elek.elek.ui.theme.elekCanvas

/** Root composable: picks the screen from the login state and the server-provided `user.state`. */
@Composable
fun ElekApp(container: AppContainer) {
    ElekTheme {
        androidx.compose.runtime.CompositionLocalProvider(LocalAppContainer provides container) {
            // Screens keep their scaffolds transparent so this pastel canvas shows through.
            // A tap that no child consumed (anything but a field or a button) dismisses the keyboard.
            val focusManager = LocalFocusManager.current
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(Unit) { detectTapGestures { focusManager.clearFocus() } }
                    .elekCanvas()
            ) { AppRoot() }
        }
    }
}

@Composable
private fun AppRoot() {
    val viewModel = appViewModel { c -> AppViewModel(c.api, c.tokenStorage, c.userStore, c.notificationManager) }
    val state by viewModel.state.collectAsStateWithLifecycle()

    when (val current = state) {
        AppState.Splash -> SplashScreen()

        AppState.ApiDown -> ApiDownScreen(onRetry = viewModel::retry)

        AppState.LoggedOut -> LoginScreen(onLoginSuccess = viewModel::onLoginSuccess)

        AppState.LoadingUser -> LoadingView()

        is AppState.LoggedIn -> {
            NotificationPermissionEffect()
            when (current.user.state.orEmpty()) {
                "register" -> RegistrationDetailScreen()
                "categories" -> OnboardingStep { nav -> CategorySelectionScreen(isOnboarding = true, nav = nav) }
                "communicationPreferences" -> OnboardingStep { nav -> CommunicationSettingsScreen(isOnboarding = true, nav = nav) }
                "" -> MainNavHost(onLoggedOut = viewModel::onLoggedOut)
                else -> LoadingView()
            }
        }
    }
}

/**
 * Asks for the notification permission once after login (Android 13+) and registers the device token
 * when it is granted (iOS `NotificationManager.requestPermissionAndRegister`). Below Android 13, or when
 * the permission is already granted, the token is registered by [AppViewModel] after the user loaded.
 */
@Composable
private fun NotificationPermissionEffect() {
    val notifications = LocalAppContainer.current.notificationManager
    var asked by rememberSaveable { mutableStateOf(false) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        notifications.onPermissionResult(granted)
    }
    LaunchedEffect(Unit) {
        if (asked) return@LaunchedEffect
        asked = true
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && notifications.needsRuntimePermission()) {
            launcher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }
}

/** Onboarding screens need an [AppNavigator] but never navigate; a dedicated controller keeps them self-contained. */
@Composable
private fun OnboardingStep(content: @Composable (AppNavigator) -> Unit) {
    val nav = AppNavigator(rememberNavController())
    Box(Modifier.fillMaxSize()) { content(nav) }
}

@Composable
private fun MainNavHost(onLoggedOut: () -> Unit) {
    val controller = rememberNavController()
    val nav = AppNavigator(controller)
    val navigationState = LocalAppContainer.current.navigationState
    val chatId by navigationState.chatIdToNavigate.collectAsStateWithLifecycle()

    // A tapped chat notification opens the chat on top of the chat tab (iOS ContentView / HomeScreen).
    LaunchedEffect(chatId) {
        val id = chatId ?: return@LaunchedEffect
        navigationState.selectTab(HomeTab.CHAT)
        navigationState.consumeChatRequest()
        nav.toChat(id)
    }

    NavHost(navController = controller, startDestination = Routes.HOME) {
        composable(Routes.HOME) { HomeScreen(onLoggedOut = onLoggedOut, nav = nav) }
        composable(Routes.PROFILE, listOf(stringArg("userId"))) { entry ->
            ProfileScreen(userId = entry.arg("userId"), nav = nav)
        }
        composable(Routes.QUESTION, listOf(stringArg("questionId"))) { entry ->
            QuestionScreen(questionId = entry.arg("questionId"), embeddedInTab = false, nav = nav)
        }
        composable(
            Routes.VOTERS,
            listOf(stringArg("choiceId"), optionalStringArg("question"), optionalStringArg("choice"))
        ) { entry ->
            VotersScreen(
                choiceId = entry.arg("choiceId"),
                question = entry.arguments?.getString("question").orEmpty(),
                choice = entry.arguments?.getString("choice").orEmpty(),
                nav = nav
            )
        }
        composable(
            Routes.COMMENTS,
            listOf(
                stringArg("type"),
                stringArg("parent"),
                navArgument("fromQuestion") {
                    type = NavType.BoolType
                    defaultValue = false
                }
            )
        ) { entry ->
            CommentsScreen(
                type = entry.arg("type"),
                parent = entry.arg("parent"),
                openedFromQuestionScreen = entry.arguments?.getBoolean("fromQuestion") ?: false,
                nav = nav
            )
        }
        composable(Routes.BADGES, listOf(stringArg("userId"))) { entry ->
            BadgesScreen(userId = entry.arg("userId"), nav = nav)
        }
        composable(Routes.BADGE_DETAIL, listOf(stringArg("badge"))) { entry ->
            BadgeDetailScreen(badge = entry.arg("badge"), nav = nav)
        }
        composable(Routes.CHAT, listOf(stringArg("chatId"))) { entry ->
            ChatDetailScreen(chatId = entry.arg("chatId"), nav = nav)
        }
        composable(Routes.FOLLOWING) { FollowingScreen(nav) }
        composable(Routes.FOLLOWED_QUESTIONS) { FollowedQuestionsScreen(nav) }
        composable(Routes.CATEGORIES) { CategorySelectionScreen(isOnboarding = false, nav = nav) }
        composable(Routes.COMMUNICATION_SETTINGS) { CommunicationSettingsScreen(isOnboarding = false, nav = nav) }
        composable(Routes.BLOCKED_USERS) { BlockedUsersScreen(nav) }
        composable(Routes.DELETE_ACCOUNT) { DeleteAccountScreen(onLoggedOut = onLoggedOut, nav = nav) }
    }
}

private fun stringArg(name: String) = navArgument(name) { type = NavType.StringType }

private fun optionalStringArg(name: String) = navArgument(name) {
    type = NavType.StringType
    nullable = true
    defaultValue = null
}

private fun androidx.navigation.NavBackStackEntry.arg(name: String): String = arguments?.getString(name).orEmpty()
