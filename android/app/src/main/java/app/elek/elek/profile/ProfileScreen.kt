package app.elek.elek.profile

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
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
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.Profile
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.ErrorView
import app.elek.elek.ui.components.ErrorWithRetry
import app.elek.elek.ui.components.LoadingView
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.HelvetiHand

@Composable
fun ProfileScreen(userId: String, nav: AppNavigator) {
    val viewModel = appViewModel(key = "profile-$userId") { c -> ProfileViewModel(c.api, c.userStore, userId) }
    val state by viewModel.state.collectAsStateWithLifecycle()
    val snackbarHost = remember { SnackbarHostState() }
    var showBlockDialog by remember { mutableStateOf(false) }
    var showMenu by remember { mutableStateOf(false) }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is ProfileEvent.OpenChat -> nav.toChat(event.chatId)
                ProfileEvent.Blocked -> nav.back()
            }
        }
    }
    val unknownError = stringResource(R.string.common_unknown_error)
    val actionError = state.actionError?.ifBlank { unknownError }
    LaunchedEffect(actionError) {
        if (actionError != null) {
            snackbarHost.showSnackbar(actionError)
            viewModel.consumeActionError()
        }
    }

    Scaffold(
        topBar = {
            ElekTopBar(
                title = stringResource(R.string.profile_title),
                onBack = nav::back,
                actions = {
                    if (state.profile != null && !state.isOwnProfile) {
                        IconButton(onClick = { showMenu = true }) {
                            Icon(Icons.Filled.MoreVert, contentDescription = stringResource(R.string.profile_more))
                        }
                        DropdownMenu(expanded = showMenu, onDismissRequest = { showMenu = false }) {
                            DropdownMenuItem(
                                text = { Text(stringResource(R.string.profile_block), color = MaterialTheme.colorScheme.error) },
                                onClick = {
                                    showMenu = false
                                    showBlockDialog = true
                                }
                            )
                        }
                    }
                }
            )
        },
        snackbarHost = { SnackbarHost(snackbarHost) },
        bottomBar = {
            val profile = state.profile
            if (profile != null && !state.isOwnProfile) {
                MessageArea(
                    profile = profile,
                    state = state,
                    onOpenChat = viewModel::openChat,
                    onShowInput = viewModel::showMessageInput,
                    onChange = viewModel::onMessageChange,
                    onSend = viewModel::sendMessage
                )
            }
        }
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize()) {
            val profile = state.profile
            when {
                state.isLoading -> LoadingView()
                state.isUserNotFound -> ErrorView(stringResource(R.string.profile_user_not_found), imageRes = R.drawable.img_wind)
                state.loadError != null -> ErrorWithRetry(state.loadError.orEmpty(), onRetry = viewModel::load)
                profile != null -> ProfileContent(profile, state.isOwnProfile, nav, onToggleFollow = viewModel::toggleFollow)
            }
        }
    }

    if (showBlockDialog) {
        AlertDialog(
            onDismissRequest = { showBlockDialog = false },
            title = { Text(stringResource(R.string.profile_block_title)) },
            text = { Text(stringResource(R.string.profile_block_message)) },
            confirmButton = {
                TextButton(onClick = {
                    showBlockDialog = false
                    viewModel.block()
                }) { Text(stringResource(R.string.profile_block), color = MaterialTheme.colorScheme.error) }
            },
            dismissButton = {
                TextButton(onClick = { showBlockDialog = false }) { Text(stringResource(R.string.common_cancel)) }
            }
        )
    }
}

@Composable
private fun ProfileContent(profile: Profile, isOwnProfile: Boolean, nav: AppNavigator, onToggleFollow: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(top = 16.dp, bottom = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        ProfileImage(profile.profileImage, size = 150.dp)
        Text(
            text = stringResource(R.string.profile_name_age, profile.name, profile.age),
            fontSize = 24.sp,
            style = MaterialTheme.typography.titleLarge
        )
        profile.similarity?.takeIf { it > 0 }?.let { similarity ->
            Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(stringResource(R.string.profile_similarity_score), style = MaterialTheme.typography.bodyLarge)
                LinearProgressIndicator(progress = similarity.toFloat().coerceIn(0f, 1f), color = ElekColors.Purple, modifier = Modifier.fillMaxWidth())
            }
        }
        val stats = listOf(
            profile.votes to R.string.profile_stat_votes,
            profile.likes to R.string.profile_stat_likes,
            profile.dislikes to R.string.profile_stat_dislikes,
            profile.comments to R.string.profile_stat_comments
        )
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            stats.chunked(STAT_COLUMNS).forEach { rowStats ->
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    rowStats.forEach { (number, label) -> StatCard(number, stringResource(label), Modifier.weight(1f)) }
                    repeat(STAT_COLUMNS - rowStats.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        }
        RaisedButton(
            title = stringResource(R.string.profile_view_badges),
            backgroundColor = ElekColors.Blue,
            onClick = { nav.toBadges(profile.id) },
            modifier = Modifier.padding(horizontal = 24.dp)
        )
        if (!isOwnProfile) {
            RaisedButton(
                title = stringResource(if (profile.isFollowing) R.string.profile_unfollow else R.string.profile_follow),
                backgroundColor = ElekColors.Purple,
                onClick = onToggleFollow,
                modifier = Modifier.padding(horizontal = 24.dp)
            )
        }
    }
}

@Composable
private fun StatCard(number: Int, label: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .border(BorderStroke(1.dp, MaterialTheme.colorScheme.onSurface.copy(alpha = 0.2f)), RoundedCornerShape(12.dp))
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Text(number.toString(), fontFamily = HelvetiHand, fontSize = 20.sp)
        Text(label, fontFamily = HelvetiHand, fontSize = 14.sp, color = ElekColors.Purple.copy(alpha = 0.8f), maxLines = 1)
    }
}

@Composable
private fun MessageArea(
    profile: Profile,
    state: ProfileUiState,
    onOpenChat: () -> Unit,
    onShowInput: () -> Unit,
    onChange: (String) -> Unit,
    onSend: () -> Unit
) {
    Column(modifier = Modifier.navigationBarsPadding().imePadding().padding(bottom = 8.dp)) {
        when {
            !profile.chatId.isNullOrEmpty() ->
                RaisedButton(stringResource(R.string.profile_open_chat), ElekColors.Blue, onOpenChat, Modifier.padding(horizontal = 24.dp))

            state.showMessageInput ->
                MessageInputBar(state.messageContent, state.isSending, onChange, onSend)

            else ->
                RaisedButton(stringResource(R.string.profile_send_message), ElekColors.Purple, onShowInput, Modifier.padding(horizontal = 24.dp))
        }
    }
}

/** Rounded text field with a circular send button (iOS `InputBarView`, 500 characters, up to 5 lines). */
@Composable
private fun MessageInputBar(text: String, isSending: Boolean, onChange: (String) -> Unit, onSend: () -> Unit) {
    val canSend = text.isNotBlank() && !isSending
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surfaceVariant)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Box(
            modifier = Modifier
                .weight(1f)
                .background(MaterialTheme.colorScheme.surface, RoundedCornerShape(20.dp))
                .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(20.dp))
                .padding(horizontal = 12.dp, vertical = 10.dp)
        ) {
            if (text.isEmpty()) {
                Text(stringResource(R.string.profile_enter_message), color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f))
            }
            BasicTextField(
                value = text,
                onValueChange = onChange,
                maxLines = MAX_INPUT_LINES,
                textStyle = TextStyle(color = MaterialTheme.colorScheme.onSurface, fontSize = 16.sp, textAlign = TextAlign.Start),
                cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                modifier = Modifier.fillMaxWidth()
            )
        }
        IconButton(
            onClick = onSend,
            enabled = canSend,
            modifier = Modifier
                .size(40.dp)
                .background(if (canSend) MaterialTheme.colorScheme.primary else ElekColors.Gray4, CircleShape)
        ) {
            Icon(
                Icons.Filled.Send,
                contentDescription = stringResource(R.string.profile_send),
                tint = if (canSend) MaterialTheme.colorScheme.onPrimary else ElekColors.Gray2,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

private const val STAT_COLUMNS = 3
private const val MAX_INPUT_LINES = 5
