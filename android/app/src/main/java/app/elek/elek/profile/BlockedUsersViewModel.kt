package app.elek.elek.profile

import androidx.lifecycle.viewModelScope
import app.elek.elek.data.ApiService
import app.elek.elek.data.BlockedUser
import kotlinx.coroutines.launch

class BlockedUsersViewModel(private val api: ApiService) : PagedListViewModel<BlockedUser>({ it.id }) {
    init {
        loadInitial()
    }

    override suspend fun fetch(before: String?, after: String?): List<BlockedUser> = api.getBlockedUsers(before, after)

    fun unblock(user: BlockedUser) {
        viewModelScope.launch {
            runCatchingApi { api.unblockUser(user.blockedUserId) }.onSuccess { removeItem { it.id == user.id } }
        }
    }
}
