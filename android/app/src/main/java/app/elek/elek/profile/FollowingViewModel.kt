package app.elek.elek.profile

import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiService
import app.elek.elek.data.FollowedUser
import kotlinx.coroutines.launch

class FollowingViewModel(private val api: ApiService) : PagedListViewModel<FollowedUser>({ it.id }) {
    init {
        loadInitial()
    }

    override suspend fun fetch(before: String?, after: String?): List<FollowedUser> = api.getFollowingUsers(before, after)

    fun unfollow(userId: String) {
        viewModelScope.launch {
            runCatchingApi { api.unfollow("user", userId) }.onSuccess { removeItem { it.userId == userId } }
        }
    }
}
