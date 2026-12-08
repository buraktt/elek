package app.elek.elek.feed

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiService
import app.elek.elek.data.FeedItem
import app.elek.elek.question.apiCall
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class FeedUiState(
    val items: List<FeedItem> = emptyList(),
    /** Items newer than the first listed one, shown as a "N new items" button. */
    val newItemsCount: Int = 0,
    /** Item after which the "eskiler" divider is drawn, set by a refresh that found new items. */
    val separatorId: String? = null,
    /** Increases whenever the list should jump to its top (a refresh inserted new items). */
    val scrollToTopTick: Int = 0,
    val isLoading: Boolean = false,
    val isRefreshing: Boolean = false
)

/** Feed pagination: `before` cursor for older items, `after` cursor for refresh and the new-items count. */
class FeedViewModel(private val api: ApiService) : ViewModel() {
    private val _state = MutableStateFlow(FeedUiState())
    val state: StateFlow<FeedUiState> = _state

    private var isLoading = false
    private var canLoadMore = true
    private var hasAppeared = false

    /** The feed tab became visible: load the first page, or poll for new items when it was shown before. */
    fun onAppear() {
        if (_state.value.items.isEmpty()) fetchFeed(null)
        if (hasAppeared && _state.value.items.isNotEmpty()) fetchFeedCount()
        hasAppeared = true
    }

    /** The last list item became visible. */
    fun loadMore() {
        _state.value.items.lastOrNull()?.let { fetchFeed(it.id) }
    }

    /** Pull to refresh or tap on the "new items" button. */
    fun refresh() {
        if (isLoading) return
        if (_state.value.items.isEmpty()) {
            canLoadMore = true
            fetchFeed(null)
            return
        }
        isLoading = true
        _state.update { it.copy(separatorId = null, isRefreshing = true) }
        viewModelScope.launch {
            val after = _state.value.items.firstOrNull()?.id
            apiCall { api.getFeed(after = after) }.onSuccess { newItems ->
                if (newItems.isNotEmpty()) {
                    _state.update { state ->
                        val items = newItems.reversed() + state.items
                        state.copy(
                            items = items,
                            separatorId = items[newItems.size - 1].id,
                            scrollToTopTick = state.scrollToTopTick + 1
                        )
                    }
                }
            }
            isLoading = false
            _state.update { it.copy(isRefreshing = false, newItemsCount = 0) }
        }
    }

    private fun fetchFeed(before: String?) {
        if (isLoading || !canLoadMore) return
        isLoading = true
        _state.update { it.copy(isLoading = true) }
        viewModelScope.launch {
            apiCall { api.getFeed(before = before) }.onSuccess { newItems ->
                if (newItems.isEmpty()) {
                    // An empty first page must not stop later loads: the feed is empty until
                    // the user's first activity. Only the end of the list stops paging.
                    if (before != null) canLoadMore = false
                } else {
                    _state.update { it.copy(items = if (before == null) newItems else it.items + newItems) }
                }
            }
            isLoading = false
            _state.update { it.copy(isLoading = false) }
        }
    }

    private fun fetchFeedCount() {
        val after = _state.value.items.firstOrNull()?.id ?: return
        viewModelScope.launch {
            apiCall { api.getFeedCount(after) }.onSuccess { count -> _state.update { it.copy(newItemsCount = count) } }
        }
    }
}
