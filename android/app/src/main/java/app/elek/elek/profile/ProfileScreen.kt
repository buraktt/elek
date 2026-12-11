package app.elek.elek.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.Profile
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.ErrorView
import app.elek.elek.ui.components.ErrorWithRetry
import app.elek.elek.ui.components.LoadingView
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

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
        containerColor = Color.Transparent,
        topBar = {
            ElekTopBar(
                title = "",
                onBack = nav::back,
                actions = {
                    if (state.profile != null && !state.isOwnProfile) {
                        IconButton(onClick = { showMenu = true }) {
                            Icon(Icons.Filled.MoreVert, contentDescription = stringResource(R.string.profile_more))
                        }
                        DropdownMenu(expanded = showMenu, onDismissRequest = { showMenu = false }) {
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = stringResource(R.string.blocked_users_block),
                                        style = MaterialTheme.typography.titleSmall,
                                        color = ElekColors.Error
                                    )
                                },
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
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            ElekScreenHeader(
                title = stringResource(R.string.profile_title),
                accent = ElekColors.Pink
            )
            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                val profile = state.profile
                when {
                    state.isLoading -> LoadingView()
                    state.isUserNotFound -> ErrorView(stringResource(R.string.profile_user_not_found), imageRes = R.drawable.img_wind)
                    state.loadError != null -> ErrorWithRetry(state.loadError.orEmpty(), onRetry = viewModel::load)
                    profile != null -> ProfileContent(profile, state.isOwnProfile, nav, onToggleFollow = viewModel::toggleFollow)
                }
            }
        }
    }

    if (showBlockDialog) {
        AlertDialog(
            onDismissRequest = { showBlockDialog = false },
            containerColor = ElekColors.Surface,
            title = {
                Text(
                    text = stringResource(R.string.profile_block_title),
                    style = MaterialTheme.typography.headlineSmall,
                    color = ElekColors.Ink
                )
            },
            text = {
                Text(
                    text = stringResource(R.string.profile_block_message),
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkSoft
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    showBlockDialog = false
                    viewModel.block()
                }) { Text(text = stringResource(R.string.blocked_users_block), color = ElekColors.Error) }
            },
            dismissButton = {
                TextButton(onClick = { showBlockDialog = false }) {
                    Text(text = stringResource(R.string.common_cancel), color = ElekColors.InkSoft)
                }
            }
        )
    }
}

@Composable
private fun ProfileContent(profile: Profile, isOwnProfile: Boolean, nav: AppNavigator, onToggleFollow: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
    ) {
        ProfileHeader(profile)
        profile.similarity?.takeIf { it > 0 }?.let { similarity -> SimilarityCard(similarity) }
        val stats = listOf(
            profile.votes to R.string.profile_stat_votes,
            profile.likes to R.string.profile_stat_likes,
            profile.dislikes to R.string.profile_stat_dislikes,
            profile.comments to R.string.profile_stat_comments,
            profile.badges to R.string.profile_stat_badges
        )
        PastelCard(modifier = Modifier.fillMaxWidth()) {
            stats.chunked(STAT_COLUMNS).forEach { rowStats ->
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)) {
                    rowStats.forEach { (number, label) ->
                        val onClick = if (label == R.string.profile_stat_badges) ({ nav.toBadges(profile.id) }) else null
                        StatCell(number, stringResource(label), Modifier.weight(1f), onClick)
                    }
                    repeat(STAT_COLUMNS - rowStats.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        }
        if (!isOwnProfile) {
            RaisedButton(
                title = stringResource(if (profile.isFollowing) R.string.common_unfollow else R.string.profile_follow),
                backgroundColor = ElekColors.Mint,
                onClick = onToggleFollow,
                modifier = Modifier.padding(horizontal = ElekSpacing.Xl)
            )
        }
    }
}

/** Ringed avatar on a pink mist card with the name in the hand font and the age underneath. */
@Composable
private fun ProfileHeader(profile: Profile) {
    PastelCard(modifier = Modifier.fillMaxWidth(), tone = ElekColors.PinkMist) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)
        ) {
            ProfileImage(imageUrl = profile.profileImage, size = 120.dp, ring = true)
            Text(
                text = profile.name,
                style = MaterialTheme.typography.headlineMedium,
                color = ElekColors.Ink,
                textAlign = TextAlign.Center
            )
            Text(
                text = stringResource(R.string.account_age, profile.age),
                style = MaterialTheme.typography.bodyMedium,
                color = ElekColors.InkSoft
            )
        }
    }
}

/** How alike the viewer and this person vote: pink bar on a pink mist track. */
@Composable
private fun SimilarityCard(similarity: Double) {
    PastelCard(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = stringResource(R.string.profile_similarity_score),
            style = MaterialTheme.typography.titleSmall,
            color = ElekColors.Ink
        )
        LinearProgressIndicator(
            progress = similarity.toFloat().coerceIn(0f, 1f),
            color = ElekColors.Pink,
            trackColor = ElekColors.PinkMist,
            modifier = Modifier
                .fillMaxWidth()
                .height(8.dp)
                .clip(RoundedCornerShape(ElekRadius.Pill))
        )
    }
}

/** One counter of the profile: hand-font number on a muted chip, muted label in the deep blue. */
@Composable
private fun StatCell(number: Int, label: String, modifier: Modifier = Modifier, onClick: (() -> Unit)? = null) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(ElekRadius.Button))
            .background(ElekColors.SurfaceMuted)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(horizontal = ElekSpacing.Sm, vertical = ElekSpacing.Md),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)
    ) {
        Text(
            text = number.toString(),
            style = MaterialTheme.typography.headlineSmall,
            color = ElekColors.Ink,
            maxLines = 1
        )
        Text(
            text = label.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = ElekColors.InkFaint,
            maxLines = 1
        )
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
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(ElekColors.Surface)
            .navigationBarsPadding()
            .imePadding()
            .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md)
    ) {
        when {
            !profile.chatId.isNullOrEmpty() ->
                RaisedButton(
                    title = stringResource(R.string.profile_open_chat),
                    backgroundColor = ElekColors.Pink,
                    onClick = onOpenChat,
                    modifier = Modifier.fillMaxWidth()
                )

            state.showMessageInput ->
                MessageInputBar(state.messageContent, state.isSending, onChange, onSend)

            else ->
                RaisedButton(
                    title = stringResource(R.string.profile_send_message),
                    backgroundColor = ElekColors.Pink,
                    onClick = onShowInput,
                    modifier = Modifier.fillMaxWidth()
                )
        }
    }
}

/** Rounded text field with a circular send button (iOS `InputBarView`, 500 characters, up to 5 lines). */
@Composable
private fun MessageInputBar(text: String, isSending: Boolean, onChange: (String) -> Unit, onSend: () -> Unit) {
    val canSend = text.isNotBlank() && !isSending
    val shape = RoundedCornerShape(ElekRadius.Button)
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)
    ) {
        Box(
            modifier = Modifier
                .weight(1f)
                .clip(shape)
                .background(ElekColors.SurfaceMuted)
                .border(1.dp, ElekColors.Hairline, shape)
                .padding(horizontal = ElekSpacing.Md, vertical = ElekSpacing.Md)
        ) {
            if (text.isEmpty()) {
                Text(
                    text = stringResource(R.string.chat_detail_enter_message),
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkFaint
                )
            }
            BasicTextField(
                value = text,
                onValueChange = onChange,
                maxLines = MAX_INPUT_LINES,
                textStyle = MaterialTheme.typography.bodyLarge.copy(color = ElekColors.Ink),
                cursorBrush = SolidColor(ElekColors.PinkDeep),
                modifier = Modifier.fillMaxWidth()
            )
        }
        IconButton(
            onClick = onSend,
            enabled = canSend,
            modifier = Modifier
                .size(44.dp)
                .clip(CircleShape)
                .background(if (canSend) ElekColors.Pink else ElekColors.SurfaceMuted)
        ) {
            Icon(
                imageVector = Icons.Filled.Send,
                contentDescription = stringResource(R.string.comments_send),
                tint = if (canSend) ElekColors.Ink else ElekColors.InkFaint,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

private const val STAT_COLUMNS = 3
private const val MAX_INPUT_LINES = 5
