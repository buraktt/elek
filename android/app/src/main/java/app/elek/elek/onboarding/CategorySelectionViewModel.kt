package app.elek.elek.onboarding

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.R
import app.elek.elek.auth.UiMessage
import app.elek.elek.data.ApiService
import app.elek.elek.data.Category
import app.elek.elek.data.CategoryStore
import app.elek.elek.data.UserStore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class CategorySelectionUiState(
    val categories: List<Category> = emptyList(),
    val selectedIds: Set<String> = emptySet(),
    val isLoading: Boolean = false,
    val loadError: String? = null,
    val isSubmitting: Boolean = false,
    val submitError: UiMessage? = null
)

/** Category picker for onboarding and for the pushed settings screen (iOS `CategorySelectionScreen`). */
class CategorySelectionViewModel(
    private val api: ApiService,
    private val userStore: UserStore,
    private val categoryStore: CategoryStore,
    private val isOnboarding: Boolean
) : ViewModel() {
    private val selected = MutableStateFlow<Set<String>>(emptySet())
    private val submitting = MutableStateFlow(false)
    private val submitError = MutableStateFlow<UiMessage?>(null)
    private val _saved = Channel<Unit>(Channel.BUFFERED)

    /** Emits after the selection was stored on the server. */
    val saved: Flow<Unit> = _saved.receiveAsFlow()

    val state: StateFlow<CategorySelectionUiState> = combine(
        categoryStore.categories,
        categoryStore.isLoading,
        categoryStore.errorMessage,
        selected,
        combine(submitting, submitError) { s, e -> s to e }
    ) { categories, loading, loadError, selectedIds, submit ->
        CategorySelectionUiState(categories, selectedIds, loading, loadError, submit.first, submit.second)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, CategorySelectionUiState())

    init {
        applyUserSelection()
        viewModelScope.launch { userStore.user.collect { applyUserSelection() } }
        viewModelScope.launch {
            categoryStore.categories.collect { categories ->
                if (categories.isNotEmpty() && selected.value.isEmpty()) applyUserSelection()
            }
        }
        if (categoryStore.categories.value.isEmpty()) loadCategories()
    }

    fun loadCategories() {
        viewModelScope.launch { categoryStore.load() }
    }

    fun toggle(id: String, isSelected: Boolean) {
        selected.update { if (isSelected) it + id else it - id }
    }

    fun submit() {
        if (submitting.value) return
        submitting.value = true
        submitError.value = null
        val ordered = categoryStore.categories.value.map { it.id }.filter { it in selected.value }
        viewModelScope.launch {
            try {
                val updated = api.updateCategories(ordered, isOnboarding)
                userStore.user.value?.let { userStore.setUser(it.copy(categories = updated)) }
                userStore.refresh()
                _saved.trySend(Unit)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                submitError.value = e.message?.takeIf { it.isNotBlank() }?.let { UiMessage.Text(it) }
                    ?: UiMessage.Res(R.string.common_unknown_error)
            } finally {
                submitting.value = false
            }
        }
    }

    /** The user's categories; when the user has none, every category is preselected. */
    private fun applyUserSelection() {
        val user = userStore.user.value ?: return
        val userCategories = user.categories.orEmpty()
        if (userCategories.isNotEmpty()) {
            selected.value = userCategories.toSet()
        } else {
            val all = categoryStore.categories.value.map { it.id }
            if (all.isNotEmpty()) selected.value = all.toSet()
        }
    }
}
