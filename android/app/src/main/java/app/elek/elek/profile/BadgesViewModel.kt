package app.elek.elek.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.common.parseIsoDate
import app.elek.elek.data.ApiService
import app.elek.elek.data.Badge
import java.text.DateFormat
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class BadgesUiState(
    val isLoading: Boolean = true,
    val expiring: List<Badge> = emptyList(),
    val permanent: List<Badge> = emptyList(),
    val errorMessage: String? = null
)

class BadgesViewModel(private val api: ApiService, private val userId: String) : ViewModel() {
    private val _state = MutableStateFlow(BadgesUiState())
    val state: StateFlow<BadgesUiState> = _state

    init {
        load()
    }

    fun load() {
        _state.update { it.copy(isLoading = true, errorMessage = null) }
        viewModelScope.launch {
            runCatchingApi { api.fetchBadges(userId) }
                .onSuccess { badges ->
                    val (expiring, permanent) = badges.partition { it.expiresAt != null }
                    _state.value = BadgesUiState(isLoading = false, expiring = expiring, permanent = permanent)
                }
                .onFailure { error -> _state.update { it.copy(isLoading = false, errorMessage = error.message ?: "") } }
        }
    }
}

/** Medium date and short time, or the raw string when it is not an ISO date (iOS `formattedDate`). */
fun formatBadgeDate(value: String): String = value.parseIsoDate()?.let { DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(it) } ?: value
