package app.elek.elek.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class PagedListState<T>(
    val items: List<T> = emptyList(),
    val isLoading: Boolean = false,
    val isRefreshing: Boolean = false,
    val hasLoaded: Boolean = false,
    val errorMessage: String? = null
)

/**
 * Cursor paged list with the iOS `FollowingViewModel` / `BlockedUsersViewModel` behaviour: the first page loads once,
 * `before` the last id loads older pages until an empty page arrives, and a refresh fetches items `after` the first id.
 */
abstract class PagedListViewModel<T>(private val idOf: (T) -> String) : ViewModel() {
    private val _state = MutableStateFlow(PagedListState<T>())
    val state: StateFlow<PagedListState<T>> = _state

    private var isBusy = false
    private var canLoadMore = true

    protected abstract suspend fun fetch(before: String?, after: String?): List<T>

    fun loadInitial() {
        if (_state.value.items.isEmpty()) loadPage(null)
    }

    fun loadMore(lastId: String) {
        if (_state.value.items.lastOrNull()?.let(idOf) == lastId) loadPage(lastId)
    }

    fun retry() {
        canLoadMore = true
        loadPage(null)
    }

    fun refresh() {
        if (isBusy) return
        isBusy = true
        _state.update { it.copy(isRefreshing = true) }
        viewModelScope.launch {
            val fresh = runCatchingApi { fetch(null, _state.value.items.firstOrNull()?.let(idOf)) }
            isBusy = false
            _state.update { it.copy(isRefreshing = false, items = fresh.getOrNull().orEmpty() + it.items) }
        }
    }

    protected fun removeItem(predicate: (T) -> Boolean) {
        _state.update { state -> state.copy(items = state.items.filterNot(predicate)) }
    }

    private fun loadPage(before: String?) {
        if (isBusy || !canLoadMore) return
        isBusy = true
        _state.update { it.copy(isLoading = true, errorMessage = null) }
        viewModelScope.launch {
            val result = runCatchingApi { fetch(before, null) }
            isBusy = false
            val page = result.getOrNull()
            if (page != null && page.isEmpty()) canLoadMore = false
            _state.update {
                it.copy(
                    isLoading = false,
                    hasLoaded = it.hasLoaded || page != null,
                    items = if (page == null) {
                        it.items
                    } else if (before == null) {
                        page
                    } else {
                        it.items + page
                    },
                    errorMessage = result.exceptionOrNull()?.message
                )
            }
        }
    }
}

internal suspend fun <R> runCatchingApi(block: suspend () -> R): Result<R> = try {
    Result.success(block())
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    Result.failure(e)
}
