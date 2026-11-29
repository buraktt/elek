package app.elek.elek.data

import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow

/** A chat changed on the server (push notification payload). iOS: `.updateChatList`. */
data class ChatUpdate(val chatId: String, val messageContent: String?, val updatedAt: String)

/** In-process events that iOS sends through NotificationCenter. */
class AppEvents {
    private val _refreshChatMessages = MutableSharedFlow<String>(extraBufferCapacity = 8)

    /** Emits the chat id whose messages should be reloaded (iOS `.refreshChatMessages`). */
    val refreshChatMessages: SharedFlow<String> = _refreshChatMessages

    private val _updateChatList = MutableSharedFlow<ChatUpdate>(extraBufferCapacity = 8)

    /** Emits when the chat list should show new last-message data (iOS `.updateChatList`). */
    val updateChatList: SharedFlow<ChatUpdate> = _updateChatList

    fun emitRefreshChatMessages(chatId: String) {
        _refreshChatMessages.tryEmit(chatId)
    }

    fun emitUpdateChatList(update: ChatUpdate) {
        _updateChatList.tryEmit(update)
    }
}
