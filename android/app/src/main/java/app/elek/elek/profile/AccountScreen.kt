package app.elek.elek.profile

import android.content.ActivityNotFoundException
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Divider
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.ListItemDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountScreen(onLoggedOut: () -> Unit, nav: AppNavigator) {
    val viewModel = appViewModel { c -> AccountViewModel(c.api, c.userStore) }
    val user by viewModel.user.collectAsStateWithLifecycle()
    val state by viewModel.state.collectAsStateWithLifecycle()
    var showPhotoSheet by remember { mutableStateOf(false) }
    var showLogoutDialog by remember { mutableStateOf(false) }
    val snackbarHost = remember { SnackbarHostState() }
    val resolver = LocalContext.current.applicationContext.contentResolver

    val pickPhoto = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) viewModel.onImageSelected { ImageProcessing.fromUri(resolver, uri) }
    }
    val takePhoto = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { bitmap ->
        if (bitmap != null) viewModel.onImageSelected { ImageProcessing.fromBitmap(bitmap, minResolution = 0) }
    }

    val message = state.message?.let {
        stringResource(
            when (it) {
                AccountMessage.ImageTooSmall -> R.string.profile_photo_too_small
                AccountMessage.ImageFailed -> R.string.profile_photo_failed
                AccountMessage.NoCamera -> R.string.profile_photo_no_camera
            }
        )
    }
    LaunchedEffect(message) {
        if (message != null) {
            snackbarHost.showSnackbar(message)
            viewModel.consumeMessage()
        }
    }

    Scaffold(
        topBar = { ElekTopBar(title = stringResource(R.string.common_account), onBack = null) },
        snackbarHost = { SnackbarHost(snackbarHost) }
    ) { padding ->
        Column(
            modifier = Modifier.padding(padding).fillMaxSize().verticalScroll(rememberScrollState()),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            user?.let { current ->
                AccountHeader(
                    user = current,
                    isUploading = state.isUploading,
                    onOpenProfile = { nav.toProfile(current.id) },
                    onEditPhoto = { showPhotoSheet = true }
                )
            }
            MenuRow(stringResource(R.string.profile_account_following), nav::toFollowing)
            MenuRow(stringResource(R.string.profile_account_followed_questions), nav::toFollowedQuestions)
            user?.let { current ->
                MenuRow(stringResource(R.string.profile_account_badges), { nav.toBadges(current.id) })
            }
            MenuRow(stringResource(R.string.common_categories), nav::toCategories)
            MenuRow(stringResource(R.string.profile_account_communication), nav::toCommunicationSettings)
            MenuRow(stringResource(R.string.profile_account_blocked_users), nav::toBlockedUsers)
            MenuRow(stringResource(R.string.profile_account_change_password), nav::toChangePassword)
            MenuRow(stringResource(R.string.profile_account_delete_account), nav::toDeleteAccount)
            MenuRow(stringResource(R.string.common_logout), { showLogoutDialog = true }, color = MaterialTheme.colorScheme.error)
        }
    }

    if (showPhotoSheet) {
        PhotoSourceSheet(
            canRemove = user?.profileImage != null,
            onDismiss = { showPhotoSheet = false },
            onTake = {
                try {
                    takePhoto.launch(null)
                } catch (e: ActivityNotFoundException) {
                    viewModel.onCameraUnavailable()
                }
            },
            onPick = { pickPhoto.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            onRemove = viewModel::removePhoto
        )
    }

    if (showLogoutDialog) {
        AlertDialog(
            onDismissRequest = { showLogoutDialog = false },
            title = { Text(stringResource(R.string.profile_logout_title)) },
            text = { Text(stringResource(R.string.profile_logout_message)) },
            confirmButton = {
                TextButton(onClick = {
                    showLogoutDialog = false
                    viewModel.logout(onLoggedOut)
                }) { Text(stringResource(R.string.profile_logout_confirm), color = MaterialTheme.colorScheme.error) }
            },
            dismissButton = {
                TextButton(onClick = { showLogoutDialog = false }) { Text(stringResource(R.string.profile_logout_cancel)) }
            }
        )
    }
}

@Composable
private fun AccountHeader(
    user: app.elek.elek.data.User,
    isUploading: Boolean,
    onOpenProfile: () -> Unit,
    onEditPhoto: () -> Unit
) {
    Box(modifier = Modifier.padding(16.dp)) {
        ProfileImage(user.profileImage, size = 200.dp, modifier = Modifier.clip(CircleShape).clickable(onClick = onOpenProfile))
        if (isUploading) {
            CircularProgressIndicator(modifier = Modifier.align(Alignment.Center))
        }
        IconButton(
            onClick = onEditPhoto,
            modifier = Modifier.align(Alignment.BottomEnd).size(40.dp).background(Color.White, CircleShape)
        ) {
            Icon(Icons.Filled.Edit, contentDescription = stringResource(R.string.profile_photo_edit), tint = MaterialTheme.colorScheme.primary)
        }
    }
    Text(text = user.name, style = MaterialTheme.typography.headlineMedium, textAlign = TextAlign.Center)
    user.birthday?.let(::calculateAge)?.let { age ->
        Text(text = stringResource(R.string.profile_account_age, age), style = MaterialTheme.typography.bodyMedium)
    }
    Divider(modifier = Modifier.padding(top = 16.dp))
}

@Composable
private fun MenuRow(title: String, onClick: () -> Unit, color: Color = Color.Unspecified) {
    Column(modifier = Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        ListItem(
            headlineContent = { Text(title, color = color) },
            trailingContent = {
                if (color == Color.Unspecified) {
                    Icon(Icons.Filled.ChevronRight, contentDescription = null, tint = ElekColors.Gray2)
                }
            },
            colors = ListItemDefaults.colors(containerColor = Color.Transparent)
        )
        Divider()
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PhotoSourceSheet(
    canRemove: Boolean,
    onDismiss: () -> Unit,
    onTake: () -> Unit,
    onPick: () -> Unit,
    onRemove: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState()
    val scope = rememberCoroutineScope()
    val choose = { action: () -> Unit ->
        scope.launch { sheetState.hide() }.invokeOnCompletion {
            onDismiss()
            action()
        }
        Unit
    }
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheetState) {
        Column(modifier = Modifier.navigationBarsPadding(), verticalArrangement = Arrangement.spacedBy(0.dp)) {
            Text(
                text = stringResource(R.string.profile_photo_select),
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.padding(horizontal = 24.dp, vertical = 8.dp)
            )
            SheetAction(Icons.Filled.PhotoCamera, stringResource(R.string.profile_photo_take)) { choose(onTake) }
            SheetAction(Icons.Filled.PhotoLibrary, stringResource(R.string.profile_photo_from_library)) { choose(onPick) }
            if (canRemove) {
                SheetAction(Icons.Filled.Delete, stringResource(R.string.profile_photo_remove), MaterialTheme.colorScheme.error) {
                    choose(onRemove)
                }
            }
        }
    }
}

@Composable
private fun SheetAction(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    color: Color = Color.Unspecified,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 24.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Icon(icon, contentDescription = null, tint = color.takeIf { it != Color.Unspecified } ?: MaterialTheme.colorScheme.onSurface)
        Text(title, color = color)
    }
}
