package app.elek.elek.chat

import app.elek.elek.data.ApiService
import app.elek.elek.data.AppEvents
import app.elek.elek.data.Chat
import app.elek.elek.data.Message
import app.elek.elek.data.Participant
import app.elek.elek.data.RepliedMessage
import app.elek.elek.ui.bubbles.BubbleHighlight
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.mockk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ChatDetailViewModelTest {
    private val api = mockk<ApiService>()
    private val events = AppEvents()

    @Before
    fun setUp() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun tearDown() = Dispatchers.resetMain()

    private fun message(id: String, sender: String = "you", minute: Int = 0, replyTo: String? = null) = Message(
        id = id,
        chatId = "chat",
        senderId = sender,
        content = "content $id",
        createdAt = "2025-07-22T06:%02d:00.000Z".format(minute),
        replyTo = replyTo
    )

    private fun chat(viewedAt: String?) = Chat(
        id = "chat",
        participants = listOf(Participant("me", "ben", null, viewedAt), Participant("you", "sen")),
        createdAt = "2025-07-20T06:00:00.000Z",
        updatedAt = "2025-07-22T06:00:00.000Z"
    )

    private fun viewModel() = ChatDetailViewModel(api, events, "chat") { "me" }

    private fun stub(viewedAt: String?, messages: List<Message>) {
        coEvery { api.getChat("chat") } returns chat(viewedAt)
        coEvery { api.getMessages("chat", null) } returns messages
        coEvery { api.viewChat("chat") } returns Unit
    }

    @Test
    fun loadsChatParticipantAndMessages() {
        stub("2025-07-22T07:00:00.000Z", listOf(message("a")))

        val state = viewModel().state.value

        assertEquals("sen", state.participant?.name)
        assertEquals(listOf("a"), state.messages.map { it.id })
        assertFalse(state.isLoading)
    }

    @Test
    fun marksChatViewedWhenNewestMessageIsNewer() {
        stub("2025-07-22T06:00:00.000Z", listOf(message("a", minute = 5)))

        val viewModel = viewModel()

        coVerify(exactly = 1) { api.viewChat("chat") }
        val viewedAt = viewModel.state.value.chat?.participants?.first { it.userId == "me" }?.lastViewedAt
        assertNotEquals("2025-07-22T06:00:00.000Z", viewedAt)
    }

    @Test
    fun doesNotMarkViewedWhenAlreadyUpToDate() {
        stub("2025-07-22T07:00:00.000Z", listOf(message("a", minute = 5)))

        viewModel()

        coVerify(exactly = 0) { api.viewChat(any()) }
    }

    @Test
    fun repliesAreResolvedFromLoadedMessages() {
        stub(null, listOf(message("b", "me", 2, replyTo = "a"), message("a", "you", 1)))

        val reply = viewModel().state.value.messages.first { it.id == "b" }

        assertEquals("content a", reply.replyToMessage?.content)
    }

    @Test
    fun refreshEventReloadsOnlyThisChat() {
        stub("2025-07-22T07:00:00.000Z", listOf(message("a")))
        val viewModel = viewModel()
        coEvery { api.getMessages("chat", null) } returns listOf(message("a"), message("b", minute = 1))

        events.emitRefreshChatMessages("other")
        assertEquals(1, viewModel.state.value.messages.size)
        events.emitRefreshChatMessages("chat")

        assertEquals(2, viewModel.state.value.messages.size)
    }

    @Test
    fun fetchMoreUsesOldestIdAndIgnoresDuplicates() {
        stub("2025-07-22T07:00:00.000Z", (1..20).map { message("m$it", minute = it) })
        coEvery { api.getMessages("chat", "m1") } returns listOf(message("m1", minute = 1))
        val viewModel = viewModel()

        viewModel.fetchMoreMessages()

        assertEquals(20, viewModel.state.value.messages.size)
        assertFalse(viewModel.state.value.canLoadMore)
    }

    @Test
    fun sendingWithReplyAttachesQuoteAndClearsReply() {
        stub("2025-07-22T07:00:00.000Z", listOf(message("a")))
        coEvery { api.createMessage("chat", "hey", "a") } returns message("n", "me", 9, replyTo = "a")
        val viewModel = viewModel()

        viewModel.selectMessageToReply("a")
        viewModel.onTextChange("hey")
        viewModel.sendMessage()

        val state = viewModel.state.value
        assertEquals(listOf("a", "n"), state.messages.map { it.id })
        assertEquals("content a", state.messages.last().replyToMessage?.content)
        assertNull(state.replyingTo)
        assertEquals("", state.messageText)
    }

    @Test
    fun failedSendRestoresText() {
        stub("2025-07-22T07:00:00.000Z", listOf(message("a")))
        coEvery { api.createMessage("chat", "hey", null) } throws java.io.IOException("offline")
        val viewModel = viewModel()

        viewModel.onTextChange("hey")
        viewModel.sendMessage()

        assertEquals("hey", viewModel.state.value.messageText)
        assertEquals(1, viewModel.state.value.messages.size)
    }

    @Test
    fun bubbleItemsQuoteWithSenderNames() {
        val quote = RepliedMessage("a", "chat", "me", "content a", "2025-07-22T06:01:00.000Z")
        val messages = listOf(message("b", "you", 2, replyTo = "a").copy(replyToMessage = quote))

        val highlight = messages.toBubbleItems("me", "sen", "Sen", "Kullanıcı").single().highlight

        assertEquals(BubbleHighlight.Reply("Sen", "content a"), highlight)
    }
}
