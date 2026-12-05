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
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.auth.asString
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.common.appViewModel
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.PastelDivider
import app.elek.elek.ui.components.PastelPill
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.components.SectionLabel
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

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
        containerColor = Color.Transparent,
        topBar = { if (!isOnboarding) ElekTopBar(title = "", onBack = nav::back) }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Lg)
        ) {
            ElekScreenHeader(
                title = stringResource(R.string.main_communication_title),
                accent = ElekColors.Blue
            )
            SectionHeader(stringResource(R.string.main_communication_threshold_header))
            PastelCard(modifier = Modifier.fillMaxWidth(), tone = ElekColors.Surface) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Slider(
                        value = state.chatThreshold.toFloat(),
                        onValueChange = { vm.setChatThreshold(it.toInt()) },
                        valueRange = 0f..100f,
                        steps = 99,
                        colors = SliderDefaults.colors(
                            thumbColor = ElekColors.PinkDeep,
                            activeTrackColor = ElekColors.Pink,
                            inactiveTrackColor = ElekColors.Hairline,
                            activeTickColor = ElekColors.Pink,
                            inactiveTickColor = ElekColors.Hairline
                        ),
                        modifier = Modifier.weight(1f)
                    )
                    PastelPill(text = state.chatThreshold.toString(), tone = ElekColors.PinkSoft)
                }
            }
            SectionHeader(stringResource(R.string.main_communication_notifications_header))
            PastelCard(modifier = Modifier.fillMaxWidth(), tone = ElekColors.Surface) {
                Column(verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)) {
                    ToggleRow(
                        label = stringResource(R.string.main_communication_notify_on_publish),
                        checked = state.notifyOnPublish,
                        accent = ElekColors.PinkDeep,
                        accentSoft = ElekColors.PinkSoft
                    ) {
                        onToggle(NotificationToggle.Publish, it)
                    }
                    PastelDivider()
                    ToggleRow(
                        label = stringResource(R.string.main_communication_notify_on_follow),
                        checked = state.notifyOnFollow,
                        accent = ElekColors.BlueDeep,
                        accentSoft = ElekColors.BlueSoft
                    ) {
                        onToggle(NotificationToggle.Follow, it)
                    }
                    PastelDivider()
                    ToggleRow(
                        label = stringResource(R.string.main_communication_notify_on_reply),
                        checked = state.notifyOnReply,
                        accent = ElekColors.PinkDeep,
                        accentSoft = ElekColors.PinkSoft
                    ) {
                        onToggle(NotificationToggle.Reply, it)
                    }
                }
            }
            if (state.permissionDenied) {
                PastelCard(modifier = Modifier.fillMaxWidth(), tone = ElekColors.PeachMist) {
                    Text(
                        text = stringResource(R.string.main_communication_permission_denied),
                        style = MaterialTheme.typography.bodyMedium,
                        color = ElekColors.Error
                    )
                    TextButton(onClick = { openNotificationSettings(context) }) {
                        Text(
                            text = stringResource(R.string.main_communication_open_settings),
                            color = ElekColors.BlueDeep
                        )
                    }
                }
            }
            state.errorMessage?.let {
                Text(text = it.asString(), style = MaterialTheme.typography.bodySmall, color = ElekColors.Error)
            }
            RaisedButton(
                title = stringResource(if (state.isSaving) R.string.common_submitting else R.string.common_submit),
                backgroundColor = ElekColors.Pink,
                onClick = ::onSave,
                enabled = !state.isSaving,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

/** Uppercase section label that opens a group of settings cards. */
@Composable
private fun SectionHeader(text: String) {
    SectionLabel(text = text, modifier = Modifier.padding(horizontal = 0.dp))
}

/** A setting row: ink label and a switch in the pink or blue pastel pair. */
@Composable
private fun ToggleRow(
    label: String,
    checked: Boolean,
    accent: Color,
    accentSoft: Color,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.titleMedium,
            color = ElekColors.Ink,
            modifier = Modifier.weight(1f)
        )
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = accent,
                checkedTrackColor = accentSoft,
                checkedBorderColor = accentSoft,
                uncheckedThumbColor = ElekColors.InkFaint,
                uncheckedTrackColor = ElekColors.SurfaceMuted,
                uncheckedBorderColor = ElekColors.Hairline
            )
        )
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
