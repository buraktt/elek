package app.elek.elek

import android.app.Application
import app.elek.elek.common.AppContainer
import app.elek.elek.common.DefaultAppContainer

class ElekApplication : Application() {
    lateinit var container: AppContainer

    override fun onCreate() {
        super.onCreate()
        container = DefaultAppContainer(this)
    }
}
