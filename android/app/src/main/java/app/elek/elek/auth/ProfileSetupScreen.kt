package app.elek.elek.auth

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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.profile.ImageProcessing
import app.elek.elek.profile.PhotoSourceSheet
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/** Shown once after the first login (server state `profile`): add a photo and change the prefilled name. */
@Composable
fun ProfileSetupScreen() {
    val vm = appViewModel { c -> ProfileSetupViewModel(c.api, c.userStore) }
    val state by vm.state.collectAsStateWithLifecycle()
    val user by vm.user.collectAsStateWithLifecycle()
    var showPhotoSheet by remember { mutableStateOf(false) }
    val resolver = LocalContext.current.applicationContext.contentResolver

    val pickPhoto = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) vm.onImageSelected { ImageProcessing.fromUri(resolver, uri) }
    }
    val takePhoto = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { bitmap ->
        if (bitmap != null) vm.onImageSelected { ImageProcessing.fromBitmap(bitmap, minResolution = 0) }
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            ElekScreenHeader(
                title = stringResource(R.string.main_profile_setup_title),
                subtitle = stringResource(R.string.main_profile_setup_subtitle),
                modifier = Modifier.statusBarsPadding(),
                accent = ElekColors.Pink
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Lg)
        ) {
            Box {
                ProfileImage(
                    imageUrl = user?.profileImage,
                    size = 128.dp,
                    ring = true,
                    modifier = Modifier
                        .clip(CircleShape)
                        .clickable(enabled = !state.isUploading, role = Role.Button) { showPhotoSheet = true }
                )
                if (state.isUploading) {
                    CircularProgressIndicator(
                        modifier = Modifier.align(Alignment.Center),
                        color = ElekColors.PinkDeep,
                        strokeWidth = 3.dp
                    )
                }
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(ElekColors.Surface)
                        .border(1.dp, ElekColors.Hairline, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Filled.PhotoCamera,
                        contentDescription = stringResource(R.string.profile_photo_edit),
                        tint = ElekColors.PinkDeep,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
            PastelCard(modifier = Modifier.fillMaxWidth(), tone = ElekColors.Surface) {
                Column(verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)) {
                    Text(
                        text = stringResource(R.string.main_profile_setup_name_label),
                        style = MaterialTheme.typography.labelMedium,
                        color = ElekColors.InkSoft
                    )
                    OutlinedTextField(
                        value = state.name,
                        onValueChange = vm::onNameChange,
                        singleLine = true,
                        textStyle = MaterialTheme.typography.bodyLarge,
                        shape = RoundedCornerShape(ElekRadius.Button),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { vm.submit() }),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = ElekColors.Ink,
                            unfocusedTextColor = ElekColors.Ink,
                            cursorColor = ElekColors.PinkDeep,
                            focusedContainerColor = ElekColors.SurfaceMuted,
                            unfocusedContainerColor = ElekColors.SurfaceMuted,
                            focusedBorderColor = ElekColors.PinkDeep,
                            unfocusedBorderColor = ElekColors.Hairline
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
            state.errorMessage?.let {
                Text(
                    text = it.asString(),
                    style = MaterialTheme.typography.bodySmall,
                    color = ElekColors.Error,
                    modifier = Modifier.fillMaxWidth()
                )
            }
            RaisedButton(
                title = stringResource(if (state.isSaving) R.string.common_submitting else R.string.common_submit),
                backgroundColor = ElekColors.Pink,
                onClick = vm::submit,
                enabled = state.isFormValid && !state.isSaving && !state.isUploading,
                modifier = Modifier.fillMaxWidth()
            )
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
                    vm.onCameraUnavailable()
                }
            },
            onPick = { pickPhoto.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            onRemove = vm::removePhoto
        )
    }
}
