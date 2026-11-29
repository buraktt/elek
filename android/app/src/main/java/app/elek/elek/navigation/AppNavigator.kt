package app.elek.elek.navigation

import android.net.Uri
import androidx.navigation.NavHostController

/** Route patterns of the main NavHost. Screens never build route strings; they call [AppNavigator]. */
object Routes {
    const val HOME = "home"
    const val PROFILE = "profile/{userId}"
    const val QUESTION = "question/{questionId}"
    const val VOTERS = "voters/{choiceId}?question={question}&choice={choice}"
    const val COMMENTS = "comments/{type}/{parent}?fromQuestion={fromQuestion}"
    const val BADGES = "badges/{userId}"
    const val BADGE_DETAIL = "badge/{badge}"
    const val CHAT = "chat/{chatId}"
    const val FOLLOWING = "following"
    const val FOLLOWED_QUESTIONS = "followedQuestions"
    const val CATEGORIES = "categories"
    const val COMMUNICATION_SETTINGS = "communicationSettings"
    const val BLOCKED_USERS = "blockedUsers"
    const val CHANGE_PASSWORD = "changePassword"
    const val DELETE_ACCOUNT = "deleteAccount"
}

/** Push-style navigation between screens (iOS NavigationLink). Sheets and dialogs stay inside the screens. */
class AppNavigator(private val controller: NavHostController) {
    fun back() {
        controller.popBackStack()
    }

    fun toProfile(userId: String) = go("profile/${enc(userId)}")

    /** Question screen opened from a feed item, comment or list (iOS `embeddedInTab: false`). */
    fun toQuestion(questionId: String) = go("question/${enc(questionId)}")

    fun toVoters(choiceId: String, question: String, choice: String) = go("voters/${enc(choiceId)}?question=${enc(question)}&choice=${enc(choice)}")

    fun toComments(type: String, parent: String, openedFromQuestionScreen: Boolean) = go("comments/${enc(type)}/${enc(parent)}?fromQuestion=$openedFromQuestionScreen")

    fun toBadges(userId: String) = go("badges/${enc(userId)}")

    fun toBadgeDetail(badge: String) = go("badge/${enc(badge)}")

    fun toChat(chatId: String) = go("chat/${enc(chatId)}")

    fun toFollowing() = go(Routes.FOLLOWING)

    fun toFollowedQuestions() = go(Routes.FOLLOWED_QUESTIONS)

    fun toCategories() = go(Routes.CATEGORIES)

    fun toCommunicationSettings() = go(Routes.COMMUNICATION_SETTINGS)

    fun toBlockedUsers() = go(Routes.BLOCKED_USERS)

    fun toChangePassword() = go(Routes.CHANGE_PASSWORD)

    fun toDeleteAccount() = go(Routes.DELETE_ACCOUNT)

    private fun go(route: String) {
        controller.navigate(route)
    }

    private fun enc(value: String): String = Uri.encode(value)
}
