package app.elek.elek.common

import android.content.Context
import app.elek.elek.data.ApiService
import app.elek.elek.data.AppEvents
import app.elek.elek.data.CategoryStore
import app.elek.elek.data.NavigationState
import app.elek.elek.data.TokenStorage
import app.elek.elek.data.UserStore
import app.elek.elek.notifications.NotificationManager

/** Hand-written dependency container; one instance lives in [app.elek.elek.ElekApplication]. */
class AppContainer(context: Context) {
    private val appContext = context.applicationContext

    val tokenStorage: TokenStorage by lazy { TokenStorage(appContext) }
    val api: ApiService by lazy { ApiService(tokenStorage) }
    val userStore: UserStore by lazy { UserStore(appContext, api, tokenStorage) }
    val categoryStore: CategoryStore by lazy { CategoryStore(api) }
    val navigationState: NavigationState by lazy { NavigationState() }
    val events: AppEvents by lazy { AppEvents() }
    val notificationManager: NotificationManager by lazy { NotificationManager(appContext, api, tokenStorage, userStore) }
}
