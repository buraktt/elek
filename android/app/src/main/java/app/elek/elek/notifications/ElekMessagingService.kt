package app.elek.elek.notifications

import android.app.NotificationChannel
import android.app.NotificationManager as SystemNotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import app.elek.elek.ElekApplication
import app.elek.elek.MainActivity
import app.elek.elek.R
import app.elek.elek.common.toIsoString
import app.elek.elek.data.ChatUpdate
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import java.util.Date

const val EXTRA_TYPE = "type"
const val EXTRA_CHAT_ID = "chatId"
const val TYPE_CHAT_MESSAGE = "chat_message"
const val DEFAULT_CHANNEL_ID = "elek_default"

/** Creates the notification channel that FCM and local notifications use. Safe to call repeatedly. */
fun ensureNotificationChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(SystemNotificationManager::class.java)
    val channel = NotificationChannel(
        DEFAULT_CHANNEL_ID,
        context.getString(R.string.app_notification_channel_default),
        SystemNotificationManager.IMPORTANCE_DEFAULT
    )
    manager.createNotificationChannel(channel)
}

/**
 * Receives FCM tokens and foreground messages (iOS `AppDelegate` messaging callbacks).
 * While the app is in the background the system shows the notification itself and a tap opens
 * [MainActivity] with the data payload as intent extras.
 */
class ElekMessagingService : FirebaseMessagingService() {
    private val container get() = (application as ElekApplication).container

    override fun onNewToken(token: String) {
        container.notificationManager.onNewToken(token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        val data = message.data
        val chatId = data[EXTRA_CHAT_ID]
        if (data[EXTRA_TYPE] == TYPE_CHAT_MESSAGE && chatId != null) {
            val body = message.notification?.body ?: data["body"]
            val updatedAt = data["updatedAt"] ?: data["timestamp"] ?: data["createdAt"] ?: Date().toIsoString()
            container.events.emitUpdateChatList(ChatUpdate(chatId, body, updatedAt))
            if (container.navigationState.currentChatId == chatId) {
                // The chat is on screen: refresh it instead of notifying.
                container.events.emitRefreshChatMessages(chatId)
                return
            }
        }
        show(message)
    }

    private fun show(message: RemoteMessage) {
        val notification = message.notification
        val title = notification?.title ?: message.data["title"] ?: return
        val body = notification?.body ?: message.data["body"]
        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) return

        ensureNotificationChannel(this)
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            message.data.forEach { (key, value) -> putExtra(key, value) }
        }
        val pending = PendingIntent.getActivity(
            this,
            System.currentTimeMillis().toInt(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val built = NotificationCompat.Builder(this, DEFAULT_CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()
        try {
            NotificationManagerCompat.from(this).notify(System.currentTimeMillis().toInt(), built)
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS was revoked between the check and the call.
        }
    }
}
