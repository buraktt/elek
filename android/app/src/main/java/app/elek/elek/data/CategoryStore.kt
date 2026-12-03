package app.elek.elek.data

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** App-wide list of categories (iOS `CategoryStore`). Call [load] from a coroutine; concurrent loads are ignored. */
class CategoryStore(private val api: ApiService) {
    private val _categories = MutableStateFlow<List<Category>>(emptyList())
    val categories: StateFlow<List<Category>> = _categories

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading

    private val _errorMessage = MutableStateFlow<String?>(null)
    val errorMessage: StateFlow<String?> = _errorMessage

    suspend fun load() {
        if (_isLoading.value) return
        _isLoading.value = true
        _errorMessage.value = null
        try {
            _categories.value = api.listCategories()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            _errorMessage.value = e.message
        } finally {
            _isLoading.value = false
        }
    }

    fun labelFor(id: String): String = _categories.value.firstOrNull { it.id == id }?.label ?: id

    fun categoryFor(id: String): Category? = _categories.value.firstOrNull { it.id == id }
}
