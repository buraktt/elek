package app.elek.elek.chat

import app.elek.elek.data.ApiService
import app.elek.elek.data.AppEvents
import app.elek.elek.data.Chat
import app.elek.elek.data.ChatUpdate
import app.elek.elek.data.Participant
import io.mockk.coEvery
import io.mockk.mockk
import java.util.Calendar
import java.util.Date
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ChatListViewModelTest {
    private val api = mockk<ApiService>()
    private val events = AppEvents()

    @Before
    fun setUp() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun tearDown() = Dispatchers.resetMain()

    private fun chat(id: String, viewedAt: String? = null, updatedAt: String = "2025-07-22T06:00:00.000Z") = Chat(
        id = id,
        participants = listOf(Participant("me", "ben", null, viewedAt), Participant("you", "sen")),
        createdAt = "2025-07-20T06:00:00.000Z",
        updatedAt = updatedAt,
        lastMessageContent = "selam"
    )

    @Test
    fun loadsFirstPage() {
        coEvery { api.getChats(null) } returns listOf(chat("a"), chat("b"))

        val state = ChatListViewModel(api, events).state.value

        assertEquals(listOf("a", "b"), state.chats.map { it.id })
        assertFalse(state.canLoadMore)
    }

    @Test
    fun fullPageAllowsLoadingMoreWithLastCreatedAtCursor() {
        val page = (1..20).map { chat("c$it") }
        coEvery { api.getChats(null) } returns page
        coEvery { api.getChats("2025-07-20T06:00:00.000Z") } returns listOf(chat("last"))
        val viewModel = ChatListViewModel(api, events)

        viewModel.loadMore()

        assertEquals(21, viewModel.state.value.chats.size)
        assertFalse(viewModel.state.value.canLoadMore)
    }

    @Test
    fun pushUpdateMovesChatToTopWithNewPreview() {
        coEvery { api.getChats(null) } returns listOf(chat("a"), chat("b"))
        val viewModel = ChatListViewModel(api, events)

        events.emitUpdateChatList(ChatUpdate("b", "yeni mesaj", "2025-07-23T06:00:00.000Z"))

        val chats = viewModel.state.value.chats
        assertEquals(listOf("b", "a"), chats.map { it.id })
        assertEquals("yeni mesaj", chats.first().lastMessageContent)
        assertEquals("2025-07-23T06:00:00.000Z", chats.first().updatedAt)
    }

    @Test
    fun pushUpdateForUnknownChatIsIgnored() {
        coEvery { api.getChats(null) } returns listOf(chat("a"))
        val viewModel = ChatListViewModel(api, events)

        events.emitUpdateChatList(ChatUpdate("zzz", "x", "2025-07-23T06:00:00.000Z"))

        assertEquals(listOf("a"), viewModel.state.value.chats.map { it.id })
    }

    @Test
    fun unreadWhenNeverViewedOrViewedBeforeLastUpdate() {
        assertTrue(chat("a", viewedAt = null).isUnread("me"))
        assertTrue(chat("a", viewedAt = "2025-07-21T06:00:00.000Z").isUnread("me"))
        assertFalse(chat("a", viewedAt = "2025-07-22T06:00:00.000Z").isUnread("me"))
        assertFalse(chat("a").isUnread("stranger"))
    }

    @Test
    fun otherParticipantIsTheNonCurrentUser() {
        assertEquals("sen", chat("a").otherParticipant("me")?.name)
    }

    @Test
    fun chatDayDistinguishesTodayYesterdayAndOlder() {
        val now = Calendar.getInstance().also { it.set(2025, Calendar.JULY, 22, 12, 0) }.time
        fun at(day: Int) = Calendar.getInstance().also { it.set(2025, Calendar.JULY, day, 8, 0) }.time

        assertEquals(ChatDay.TODAY, chatDay(at(22), now))
        assertEquals(ChatDay.YESTERDAY, chatDay(at(21), now))
        assertEquals(ChatDay.OTHER, chatDay(at(10), now))
        assertEquals(ChatDay.OTHER, chatDay(Date(0), now))
    }
}
