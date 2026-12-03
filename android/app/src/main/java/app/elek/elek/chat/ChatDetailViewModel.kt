package app.elek.elek.chat

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.common.parseIsoDate
import app.elek.elek.common.toIsoString
import app.elek.elek.data.ApiService
import app.elek.elek.data.AppEvents
import app.elek.elek.data.Chat
import app.elek.elek.data.Message
import app.elek.elek.data.Participant
import app.elek.elek.data.RepliedMessage
import app.elek.elek.ui.bubbles.BubbleHighlight
import app.elek.elek.ui.bubbles.BubbleItem
import java.util.Date
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

private const val PAGE_SIZE = 20

data class ChatDetailUiState(
    val messages: List<Message> = emptyList(),
    val isLoading: Boolean = false,
    val canLoadMore: Boolean = true,
    val chat: Chat? = null,
    val participant: Participant? = null,
    val replyingTo: Message? = null,
    val messageText: String = ""
)

/** One conversation (iOS `ChatDetailViewModel`). [currentUserId] is read lazily because the user may load later. */
class ChatDetailViewModel(
    private val api: ApiService,
    events: AppEvents,
    private val chatId: String,
    private val currentUserId: () -> String?
) : ViewModel() {
    private val _state = MutableStateFlow(ChatDetailUiState())
    val state: StateFlow<ChatDetailUiState> = _state.asStateFlow()

    init {
        viewModelScope.launch {
            events.refreshChatMessages.filter { it == chatId }.collect { fetchChatAndMessages() }
        }
        fetchChatAndMessages()
    }

    fun onTextChange(text: String) = _state.update { it.copy(messageText = text) }

    fun selectMessageToReply(messageId: String) {
        val message = _state.value.messages.firstOrNull { it.id == messageId } ?: return
        _state.update { it.copy(replyingTo = message) }
    }

    fun cancelReply() = _state.update { it.copy(replyingTo = null) }

    /** Reloads the chat and its newest messages, then marks the chat as viewed. */
    fun fetchChatAndMessages() {
        _state.update { it.copy(isLoading = true) }
        viewModelScope.launch {
            val (chat, messages) = coroutineScope {
                val chat = async { runCatchingApi { api.getChat(chatId) } }
                val messages = async { runCatchingApi { api.getMessages(chatId, null) } }
                chat.await() to messages.await()
            }
            _state.update { state ->
                var next = state
                if (chat != null) {
                    val other = chat.participants.firstOrNull { it.userId != currentUserId() }
                    next = next.copy(chat = chat, participant = other ?: next.participant)
                }
                if (messages != null) {
                    next = if (messages.isEmpty()) {
                        next.copy(canLoadMore = false)
                    } else {
                        next.copy(messages = populateReplies(messages), canLoadMore = messages.size == PAGE_SIZE)
                    }
                }
                next.copy(isLoading = false)
            }
            markAsViewedIfNeeded()
        }
    }

    private suspend fun markAsViewedIfNeeded() {
        val userId = currentUserId() ?: return
        val state = _state.value
        val me = state.chat?.participants?.firstOrNull { it.userId == userId } ?: return
        val lastMessage = state.messages.maxByOrNull { it.createdAt.toDate() } ?: return
        val viewedAt = me.lastViewedAt?.parseIsoDate()
        val lastMessageAt = lastMessage.createdAt.parseIsoDate()
        if (viewedAt != null && (lastMessageAt == null || !viewedAt.before(lastMessageAt))) return
        runCatchingApi { api.viewChat(chatId) } ?: return
        val now = Date().toIsoString()
        _state.update { current ->
            current.copy(
                chat = current.chat?.copy(
                    participants = current.chat.participants.map { if (it.userId == userId) it.copy(lastViewedAt = now) else it }
                )
            )
        }
    }

    /** Loads the next older page. */
    fun fetchMoreMessages() {
        val current = _state.value
        if (current.isLoading || !current.canLoadMore) return
        val oldestId = current.messages.minByOrNull { it.createdAt.toDate() }?.id
        _state.update { it.copy(isLoading = true) }
        viewModelScope.launch {
            val page = runCatchingApi { api.getMessages(chatId, oldestId) }
            _state.update { state ->
                val fresh = page.orEmpty().filter { m -> state.messages.none { it.id == m.id } }
                when {
                    page == null -> state.copy(isLoading = false)

                    fresh.isEmpty() -> state.copy(isLoading = false, canLoadMore = false)

                    else -> state.copy(
                        isLoading = false,
                        messages = populateReplies(state.messages + fresh),
                        canLoadMore = page.size == PAGE_SIZE
                    )
                }
            }
        }
    }

    fun sendMessage() {
        val current = _state.value
        val content = current.messageText
        if (content.isBlank()) return
        val replyingTo = current.replyingTo
        _state.update { it.copy(messageText = "") }
        viewModelScope.launch {
            val message = runCatchingApi { api.createMessage(chatId, content, replyingTo?.id) }
            if (message == null) {
                _state.update { if (it.messageText.isEmpty()) it.copy(messageText = content) else it }
                return@launch
            }
            val sent = if (replyingTo != null) message.copy(replyToMessage = replyingTo.toReplied()) else message
            _state.update { it.copy(messages = it.messages + sent, replyingTo = null) }
        }
    }

    private suspend fun <T> runCatchingApi(block: suspend () -> T): T? = try {
        block()
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        null
    }
}

private fun String.toDate(): Date = parseIsoDate() ?: Date(0)

private fun Message.toReplied() = RepliedMessage(id = id, chatId = chatId, senderId = senderId, content = content, createdAt = createdAt)

/** Fills `replyToMessage` from the loaded messages where the server only sent the `replyTo` id. */
fun populateReplies(messages: List<Message>): List<Message> {
    val byId = messages.associateBy { it.id }
    return messages.map { message ->
        val referenced = message.replyTo?.let { byId[it] }
        if (message.replyToMessage == null && referenced != null) message.copy(replyToMessage = referenced.toReplied()) else message
    }
}

/** Maps messages to bubble items; replies carry a quote of the original with the sender's display name. */
fun List<Message>.toBubbleItems(
    currentUserId: String?,
    participantName: String?,
    youLabel: String,
    userLabel: String
): List<BubbleItem> = map { message ->
    BubbleItem(
        id = message.id,
        authorId = message.senderId,
        profileImageUrl = null,
        displayName = null,
        text = message.content,
        createdAt = message.createdAt.toDate(),
        highlight = message.replyToMessage?.let {
            BubbleHighlight.Reply(if (it.senderId == currentUserId) youLabel else participantName ?: userLabel, it.content)
        }
    )
}
