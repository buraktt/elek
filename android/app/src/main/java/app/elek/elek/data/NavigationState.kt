package app.elek.elek.data

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** Cross-screen navigation state (iOS `NavigationState`). Screens refer to a tab by [HomeTab], never by index. */
class NavigationState {
    private val _selectedTab = MutableStateFlow(HomeTab.FEED)
    val selectedTab: StateFlow<HomeTab> = _selectedTab

    /** Question id to show in the question tab after voting (iOS `votedQuestionId`). */
    private val _votedQuestionId = MutableStateFlow<String?>(null)
    val votedQuestionId: StateFlow<String?> = _votedQuestionId

    /** Chat opened from a push notification; consumed by the app shell. */
    private val _chatIdToNavigate = MutableStateFlow<String?>(null)
    val chatIdToNavigate: StateFlow<String?> = _chatIdToNavigate

    /** Chat currently on screen; used to suppress notifications for it. */
    @Volatile
    var currentChatId: String? = null

    fun selectTab(tab: HomeTab) {
        _selectedTab.value = tab
    }

    fun setVotedQuestionId(id: String?) {
        _votedQuestionId.value = id
    }

    fun requestChat(chatId: String?) {
        _chatIdToNavigate.value = chatId
    }

    fun consumeChatRequest() {
        _chatIdToNavigate.value = null
    }
}

/** Tab order of both clients, see `.agents/docs/design.md`. */
enum class HomeTab { FEED, QUESTION, CHAT, PEOPLE, ACCOUNT }
