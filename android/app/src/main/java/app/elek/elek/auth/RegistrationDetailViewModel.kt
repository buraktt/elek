package app.elek.elek.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.elek.elek.R
import app.elek.elek.common.toIsoString
import app.elek.elek.data.ApiService
import app.elek.elek.data.UserStore
import java.util.Calendar
import java.util.Date
import java.util.TimeZone
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

private const val MIN_AGE_YEARS = 18

/** Local noon of the calendar day, so the stored instant stays on that day in every time zone. */
internal fun localNoon(year: Int, month: Int, day: Int): Long = Calendar.getInstance().apply {
    clear()
    set(year, month, day, 12, 0, 0)
}.timeInMillis

/** The UTC midnight that Material's DatePicker uses for the local calendar day of [millis]. */
fun utcMidnightOf(millis: Long): Long {
    val local = Calendar.getInstance().apply { timeInMillis = millis }
    return Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
        clear()
        set(local.get(Calendar.YEAR), local.get(Calendar.MONTH), local.get(Calendar.DAY_OF_MONTH))
    }.timeInMillis
}

data class RegistrationUiState(
    val name: String = "",
    val birthdayMillis: Long,
    val errorMessage: UiMessage? = null,
    val isFormValid: Boolean = false,
    val isLoading: Boolean = false
)

/** Name and birthday step of onboarding (iOS `RegistrationDetailScreen`), prefilled with the provider name. */
class RegistrationDetailViewModel(
    private val api: ApiService,
    private val userStore: UserStore,
    private val now: () -> Long = System::currentTimeMillis
) : ViewModel() {
    // The server stores the name from Google or Apple at the first login; it starts in the field.
    private val _state = MutableStateFlow(
        RegistrationUiState(name = userStore.user.value?.name.orEmpty(), birthdayMillis = now())
    )
    val state: StateFlow<RegistrationUiState> = _state.asStateFlow()

    fun onNameChange(name: String) {
        _state.update { it.validated(name, it.birthdayMillis) }
    }

    /** [utcMillis] is the value of Material's DatePicker (UTC midnight of the chosen day). */
    fun onBirthdayPicked(utcMillis: Long) {
        val utc = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply { timeInMillis = utcMillis }
        val birthday = localNoon(utc.get(Calendar.YEAR), utc.get(Calendar.MONTH), utc.get(Calendar.DAY_OF_MONTH))
        _state.update { it.validated(it.name, birthday) }
    }

    fun submit() {
        val current = _state.value
        val error = validate(current.name, current.birthdayMillis)
        if (error != null || current.isLoading) {
            _state.update { it.copy(errorMessage = error, isFormValid = false) }
            return
        }
        _state.update { it.copy(isLoading = true) }
        viewModelScope.launch {
            try {
                val info = mapOf("name" to current.name.trim(), "birthdate" to Date(current.birthdayMillis).toIsoString())
                userStore.setUser(api.updateUserInfo(info))
                _state.update { it.copy(isLoading = false) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                val message = e.message?.takeIf { it.isNotBlank() }?.let { UiMessage.Text(it) } ?: UiMessage.Res(R.string.common_unknown_error)
                _state.update { it.copy(isLoading = false, errorMessage = message) }
            }
        }
    }

    private fun RegistrationUiState.validated(name: String, birthday: Long): RegistrationUiState {
        val error = validate(name, birthday)
        return copy(name = name, birthdayMillis = birthday, errorMessage = error, isFormValid = error == null)
    }

    private fun validate(name: String, birthday: Long): UiMessage? {
        if (name.isBlank()) return UiMessage.Res(R.string.registration_detail_name_required)
        val today = endOfDay(now(), 0)
        if (birthday > today) return UiMessage.Res(R.string.registration_detail_birthday_future)
        if (birthday > endOfDay(now(), -MIN_AGE_YEARS)) return UiMessage.Res(R.string.registration_detail_too_young)
        return null
    }

    private fun endOfDay(millis: Long, yearsOffset: Int): Long = Calendar.getInstance().apply {
        timeInMillis = millis
        add(Calendar.YEAR, yearsOffset)
        set(Calendar.HOUR_OF_DAY, 23)
        set(Calendar.MINUTE, 59)
        set(Calendar.SECOND, 59)
        set(Calendar.MILLISECOND, 999)
    }.timeInMillis
}
