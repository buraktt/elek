package app.elek.elek.onboarding

import android.Manifest
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.auth.asString
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.common.appViewModel
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors

/** What the pending notification permission request was started for. */
private sealed interface PermissionRequest {
    data class Toggle(val toggle: NotificationToggle) : PermissionRequest
    object Save : PermissionRequest
}

/**
 * Chat threshold and notification settings. The notification permission is requested only when the user
 * switches a notification on or saves with one on, never at launch.
 */
@Composable
fun CommunicationSettingsScreen(isOnboarding: Boolean, nav: AppNavigator) {
    val container = LocalAppContainer.current
    val vm = appViewModel { c -> CommunicationSettingsViewModel(c.api, c.userStore, isOnboarding) }
    val state by vm.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val notifications = container.notificationManager
    var pending by remember { mutableStateOf<PermissionRequest?>(null) }

    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        notifications.onPermissionResult(granted)
        val request = pending
        pending = null
        when {
            request is PermissionRequest.Toggle && granted -> vm.setNotification(request.toggle, true)
            request is PermissionRequest.Toggle -> vm.onPermissionDenied()
            request is PermissionRequest.Save -> vm.save(notifications.hasPermission())
        }
    }

    fun requestPermission(request: PermissionRequest) {
        if (notifications.needsRuntimePermission() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pending = request
            permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else if (request is PermissionRequest.Save) {
            vm.save(notifications.hasPermission())
        } else {
            vm.onPermissionDenied()
        }
    }

    fun onToggle(toggle: NotificationToggle, enabled: Boolean) {
        if (enabled && !notifications.hasPermission()) {
            requestPermission(PermissionRequest.Toggle(toggle))
        } else {
            vm.setNotification(toggle, enabled)
        }
    }

    fun onSave() {
        if (state.anyNotificationOn && !notifications.hasPermission()) {
            requestPermission(PermissionRequest.Save)
        } else {
            vm.save(true)
        }
    }

    LaunchedEffect(vm) { vm.saved.collect { if (!isOnboarding) nav.back() } }

    Scaffold(
        topBar = {
            ElekTopBar(title = stringResource(R.string.main_communication_title), onBack = if (isOnboarding) null else nav::back)
        }
    ) { padding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            SectionHeader(stringResource(R.string.main_communication_threshold_header))
            Column {
                Slider(
                    value = state.chatThreshold.toFloat(),
                    onValueChange = { vm.setChatThreshold(it.toInt()) },
                    valueRange = 0f..100f,
                    steps = 99
                )
                Text(
                    text = state.chatThreshold.toString(),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            SectionHeader(stringResource(R.string.main_communication_notifications_header))
            ToggleRow(stringResource(R.string.main_communication_notify_on_publish), state.notifyOnPublish) {
                onToggle(NotificationToggle.Publish, it)
            }
            ToggleRow(stringResource(R.string.main_communication_notify_on_follow), state.notifyOnFollow) {
                onToggle(NotificationToggle.Follow, it)
            }
            ToggleRow(stringResource(R.string.main_communication_notify_on_reply), state.notifyOnReply) {
                onToggle(NotificationToggle.Reply, it)
            }
            if (state.permissionDenied) {
                Text(text = stringResource(R.string.main_communication_permission_denied), color = MaterialTheme.colorScheme.error)
                TextButton(onClick = { openNotificationSettings(context) }) {
                    Text(stringResource(R.string.main_communication_open_settings))
                }
            }
            state.errorMessage?.let { Text(text = it.asString(), color = MaterialTheme.colorScheme.error) }
            RaisedButton(
                title = stringResource(if (state.isSaving) R.string.common_submitting else R.string.common_submit),
                backgroundColor = ElekColors.Blue,
                onClick = ::onSave,
                enabled = !state.isSaving,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
private fun SectionHeader(text: String) {
    Text(text = text, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
}

@Composable
private fun ToggleRow(label: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(text = label, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

private fun openNotificationSettings(context: Context) {
    val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
    } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))
    }
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}
