package app.elek.elek.chat

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.common.parseIsoDate
import app.elek.elek.data.ApiService
import app.elek.elek.data.AppEvents
import app.elek.elek.data.Chat
import app.elek.elek.data.ChatUpdate
import app.elek.elek.data.Participant
import java.util.Calendar
import java.util.Date
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

private const val PAGE_SIZE = 20

data class ChatListUiState(
    val chats: List<Chat> = emptyList(),
    val isLoading: Boolean = false,
    val canLoadMore: Boolean = true
)

/** Chat list tab (iOS `ChatViewModel`). */
class ChatListViewModel(private val api: ApiService, events: AppEvents) : ViewModel() {
    private val _state = MutableStateFlow(ChatListUiState())
    val state: StateFlow<ChatListUiState> = _state.asStateFlow()

    init {
        viewModelScope.launch { events.updateChatList.collect(::applyUpdate) }
        refresh()
    }

    /** Reloads the first page; called whenever the tab becomes visible. */
    fun refresh() {
        if (_state.value.isLoading) return
        _state.update { it.copy(isLoading = true) }
        viewModelScope.launch {
            try {
                val chats = api.getChats(null)
                _state.update { it.copy(isLoading = false, chats = chats, canLoadMore = chats.size == PAGE_SIZE) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _state.update { it.copy(isLoading = false) }
            }
        }
    }

    fun loadMore() {
        val current = _state.value
        if (current.isLoading || !current.canLoadMore) return
        _state.update { it.copy(isLoading = true) }
        viewModelScope.launch {
            try {
                val chats = api.getChats(current.chats.lastOrNull()?.createdAt)
                _state.update {
                    val fresh = chats.filter { c -> it.chats.none { old -> old.id == c.id } }
                    it.copy(isLoading = false, chats = it.chats + fresh, canLoadMore = chats.size == PAGE_SIZE)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _state.update { it.copy(isLoading = false) }
            }
        }
    }

    /** Applies a push update to a known chat and moves it to the top. */
    private fun applyUpdate(update: ChatUpdate) {
        _state.update { state ->
            val chat = state.chats.firstOrNull { it.id == update.chatId } ?: return@update state
            val updated = if (update.messageContent != null) {
                chat.copy(updatedAt = update.updatedAt, lastMessageContent = update.messageContent)
            } else {
                chat
            }
            state.copy(chats = listOf(updated) + state.chats.filter { it.id != chat.id })
        }
    }
}

/** The other participant of a one-to-one chat. */
fun Chat.otherParticipant(currentUserId: String?): Participant? = participants.firstOrNull { it.userId != currentUserId }

/** A chat is unread when the current user never viewed it or viewed it before its last update. */
fun Chat.isUnread(currentUserId: String?): Boolean {
    val me = participants.firstOrNull { it.userId == currentUserId } ?: return false
    val viewedAt = me.lastViewedAt?.takeIf { it.isNotEmpty() } ?: return true
    val viewed = viewedAt.parseIsoDate() ?: return true
    val updated = updatedAt.parseIsoDate() ?: return true
    return viewed.before(updated)
}

enum class ChatDay { TODAY, YESTERDAY, OTHER }

/** Which label style the chat list uses for [date] (time today, "yesterday", short date). */
fun chatDay(date: Date, now: Date = Date()): ChatDay {
    fun Date.dayOfYear() = Calendar.getInstance().also { it.time = this }.let { it.get(Calendar.YEAR) * 400 + it.get(Calendar.DAY_OF_YEAR) }
    val yesterday = Calendar.getInstance().also {
        it.time = now
        it.add(Calendar.DAY_OF_YEAR, -1)
    }.time
    return when (date.dayOfYear()) {
        now.dayOfYear() -> ChatDay.TODAY
        yesterday.dayOfYear() -> ChatDay.YESTERDAY
        else -> ChatDay.OTHER
    }
}
