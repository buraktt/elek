package app.elek.elek

import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import app.elek.elek.app.ElekApp
import app.elek.elek.common.AppContainer
import app.elek.elek.data.HomeTab
import app.elek.elek.notifications.EXTRA_CHAT_ID
import app.elek.elek.notifications.EXTRA_TYPE
import app.elek.elek.notifications.TYPE_CHAT_MESSAGE

class MainActivity : ComponentActivity() {
    private val container: AppContainer get() = (application as ElekApplication).container

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Light-only pastel design: dark system bar icons whatever the system theme is.
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT)
        )
        // iOS blurs the app in the app switcher; Android hides the recents thumbnail instead.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) setRecentsScreenshotEnabled(false)
        handleNotificationIntent(intent)
        setContent { ElekApp(container) }
    }

    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleNotificationIntent(intent)
    }

    /** Push notifications carry `type` and `chatId` as intent extras (FCM data payload or our local notification). */
    private fun handleNotificationIntent(intent: Intent?) {
        val extras = intent?.extras ?: return
        val chatId = extras.getString(EXTRA_CHAT_ID)
        if (extras.getString(EXTRA_TYPE) == TYPE_CHAT_MESSAGE && !chatId.isNullOrEmpty()) {
            container.navigationState.selectTab(HomeTab.CHAT)
            if (container.navigationState.currentChatId != chatId) container.navigationState.requestChat(chatId)
        }
    }
}
