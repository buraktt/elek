package app.elek.elek

import android.app.Application
import app.elek.elek.common.AppContainer
import app.elek.elek.notifications.ensureNotificationChannel

class ElekApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        ensureNotificationChannel(this)
    }
}
