package app.elek.elek.profile

import android.content.ActivityNotFoundException
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.DeleteForever
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.MilitaryTech
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.User
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.PastelDivider
import app.elek.elek.ui.components.PastelIconBadge
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing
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
        containerColor = Color.Transparent,
        topBar = {
            ElekScreenHeader(
                title = stringResource(R.string.common_account),
                modifier = Modifier.statusBarsPadding(),
                accent = ElekColors.Pink
            )
        },
        snackbarHost = { SnackbarHost(snackbarHost) }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xl)
        ) {
            user?.let { current ->
                AccountHeader(
                    user = current,
                    isUploading = state.isUploading,
                    onOpenProfile = { nav.toProfile(current.id) },
                    onEditPhoto = { showPhotoSheet = true }
                )
            }
            PastelCard(modifier = Modifier.fillMaxWidth(), padding = PaddingValues(0.dp)) {
                Column {
                    MenuRow(
                        icon = Icons.Filled.People,
                        title = stringResource(R.string.profile_account_following),
                        tone = ElekColors.Blue,
                        onClick = nav::toFollowing
                    )
                    MenuDivider()
                    MenuRow(
                        icon = Icons.Filled.HelpOutline,
                        title = stringResource(R.string.profile_account_followed_questions),
                        tone = ElekColors.Lilac,
                        onClick = nav::toFollowedQuestions
                    )
                    user?.let { current ->
                        MenuDivider()
                        MenuRow(
                            icon = Icons.Filled.MilitaryTech,
                            title = stringResource(R.string.profile_account_badges),
                            tone = ElekColors.Lemon,
                            onClick = { nav.toBadges(current.id) }
                        )
                    }
                    MenuDivider()
                    MenuRow(
                        icon = Icons.Filled.Category,
                        title = stringResource(R.string.common_categories),
                        tone = ElekColors.Mint,
                        onClick = nav::toCategories
                    )
                    MenuDivider()
                    MenuRow(
                        icon = Icons.Filled.Tune,
                        title = stringResource(R.string.profile_account_communication),
                        tone = ElekColors.Blue,
                        onClick = nav::toCommunicationSettings
                    )
                    MenuDivider()
                    MenuRow(
                        icon = Icons.Filled.Block,
                        title = stringResource(R.string.profile_account_blocked_users),
                        tone = ElekColors.Peach,
                        onClick = nav::toBlockedUsers
                    )
                    MenuDivider()
                    MenuRow(
                        icon = Icons.Filled.Lock,
                        title = stringResource(R.string.profile_account_change_password),
                        tone = ElekColors.Lilac,
                        onClick = nav::toChangePassword
                    )
                    MenuDivider()
                    MenuRow(
                        icon = Icons.Filled.DeleteForever,
                        title = stringResource(R.string.profile_account_delete_account),
                        tone = ElekColors.Pink,
                        labelColor = ElekColors.Error,
                        onClick = nav::toDeleteAccount
                    )
                    MenuDivider()
                    MenuRow(
                        icon = Icons.Filled.Logout,
                        title = stringResource(R.string.common_logout),
                        tone = ElekColors.Peach,
                        labelColor = ElekColors.Error,
                        showChevron = false,
                        onClick = { showLogoutDialog = true }
                    )
                }
            }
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
            containerColor = ElekColors.Surface,
            title = {
                Text(
                    text = stringResource(R.string.profile_logout_title),
                    style = MaterialTheme.typography.headlineSmall,
                    color = ElekColors.Ink
                )
            },
            text = {
                Text(
                    text = stringResource(R.string.profile_logout_message),
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkSoft
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    showLogoutDialog = false
                    viewModel.logout(onLoggedOut)
                }) { Text(text = stringResource(R.string.profile_logout_confirm), color = ElekColors.Error) }
            },
            dismissButton = {
                TextButton(onClick = { showLogoutDialog = false }) {
                    Text(text = stringResource(R.string.profile_logout_cancel), color = ElekColors.InkSoft)
                }
            }
        )
    }
}

/** The signed-in person on a pink mist card: ringed avatar with an edit button, name and age. */
@Composable
private fun AccountHeader(
    user: User,
    isUploading: Boolean,
    onOpenProfile: () -> Unit,
    onEditPhoto: () -> Unit
) {
    PastelCard(modifier = Modifier.fillMaxWidth(), tone = ElekColors.PinkMist) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)
        ) {
            Box {
                ProfileImage(
                    imageUrl = user.profileImage,
                    size = 96.dp,
                    ring = true,
                    modifier = Modifier.clip(CircleShape).clickable(onClick = onOpenProfile)
                )
                if (isUploading) {
                    CircularProgressIndicator(
                        modifier = Modifier.align(Alignment.Center),
                        color = ElekColors.PinkDeep,
                        strokeWidth = 3.dp
                    )
                }
                IconButton(
                    onClick = onEditPhoto,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(ElekColors.Surface)
                        .border(1.dp, ElekColors.Hairline, CircleShape)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Edit,
                        contentDescription = stringResource(R.string.profile_photo_edit),
                        tint = ElekColors.PinkDeep,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
            Text(
                text = user.name,
                style = MaterialTheme.typography.headlineMedium,
                color = ElekColors.Ink,
                textAlign = TextAlign.Center
            )
            user.birthday?.let(::calculateAge)?.let { age ->
                Text(
                    text = stringResource(R.string.profile_account_age, age),
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkSoft
                )
            }
        }
    }
}

/** One setting of the account list: pastel icon badge, ink label and a faint chevron. */
@Composable
private fun MenuRow(
    icon: ImageVector,
    title: String,
    tone: Color,
    onClick: () -> Unit,
    labelColor: Color = ElekColors.Ink,
    showChevron: Boolean = true
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Lg - 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Lg)
    ) {
        PastelIconBadge(icon = icon, tone = tone)
        Text(
            text = title,
            style = MaterialTheme.typography.titleMedium,
            color = labelColor,
            modifier = Modifier.weight(1f)
        )
        if (showChevron) {
            Icon(imageVector = Icons.Filled.ChevronRight, contentDescription = null, tint = ElekColors.InkFaint)
        }
    }
}

/** Hairline between two settings rows, inset to the label. */
@Composable
private fun MenuDivider() {
    PastelDivider(modifier = Modifier.padding(start = 68.dp, end = ElekSpacing.Lg))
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
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = ElekColors.Surface
    ) {
        Column(modifier = Modifier.navigationBarsPadding()) {
            Text(
                text = stringResource(R.string.profile_photo_select),
                style = MaterialTheme.typography.headlineSmall,
                color = ElekColors.Ink,
                modifier = Modifier.padding(horizontal = ElekSpacing.Xl, vertical = ElekSpacing.Md)
            )
            SheetAction(Icons.Filled.PhotoCamera, stringResource(R.string.profile_photo_take)) { choose(onTake) }
            SheetAction(Icons.Filled.PhotoLibrary, stringResource(R.string.profile_photo_from_library)) { choose(onPick) }
            if (canRemove) {
                SheetAction(Icons.Filled.Delete, stringResource(R.string.profile_photo_remove), destructive = true) {
                    choose(onRemove)
                }
            }
        }
    }
}

@Composable
private fun SheetAction(icon: ImageVector, title: String, destructive: Boolean = false, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = ElekSpacing.Xl, vertical = ElekSpacing.Md),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
    ) {
        PastelIconBadge(icon = icon, tone = if (destructive) ElekColors.Pink else ElekColors.Blue)
        Text(
            text = title,
            style = MaterialTheme.typography.titleMedium,
            color = if (destructive) ElekColors.Error else ElekColors.Ink
        )
    }
}
