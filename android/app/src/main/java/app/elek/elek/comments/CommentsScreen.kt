package app.elek.elek.comments

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.common.appViewModel
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.question.VoteSheet
import app.elek.elek.ui.bubbles.BubbleList
import app.elek.elek.ui.bubbles.InputBar
import app.elek.elek.ui.bubbles.shouldShowChoice
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

/** Comments of a question (iOS `CommentsScreen`). */
@Composable
fun CommentsScreen(type: String, parent: String, openedFromQuestionScreen: Boolean, nav: AppNavigator) {
    val container = LocalAppContainer.current
    val viewModel = appViewModel { CommentsViewModel(it.api, type, parent) }
    val state by viewModel.state.collectAsStateWithLifecycle()
    val user by container.userStore.user.collectAsStateWithLifecycle()
    var showVoteSheet by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { container.userStore.refresh() }

    val items = remember(state.comments, state.question) { state.comments.toBubbleItems(type, state.question) }

    Scaffold(
        containerColor = Color.Transparent,
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        topBar = { ElekTopBar(title = "", onBack = nav::back) }
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize().imePadding()) {
            Column(modifier = Modifier.fillMaxSize()) {
                ElekScreenHeader(
                    title = stringResource(R.string.common_comment),
                    accent = ElekColors.Mint
                )
                val question = state.question
                QuestionPreview(
                    text = question?.text.orEmpty(),
                    onClick = question?.takeIf { !openedFromQuestionScreen }?.let { { nav.toQuestion(it.id) } }
                )
                if (!state.isNotVoted) {
                    state.errorMessage?.let {
                        Text(
                            text = it,
                            style = MaterialTheme.typography.bodySmall,
                            color = ElekColors.Error,
                            modifier = Modifier.padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Xs)
                        )
                    }
                    BubbleList(
                        items = items,
                        currentUserId = user?.id,
                        isLoading = state.isLoading,
                        canLoadMore = state.canLoadMore,
                        onLoadMore = viewModel::loadComments,
                        onAvatarClick = nav::toProfile,
                        showHighlight = ::shouldShowChoice,
                        modifier = Modifier.weight(1f)
                    )
                    InputBar(
                        placeholder = stringResource(R.string.comments_enter_comment),
                        text = state.newCommentText,
                        onTextChange = viewModel::onTextChange,
                        onSend = viewModel::sendComment
                    )
                }
            }
            state.loadError?.let { error ->
                LoadErrorOverlay(
                    message = when (error) {
                        CommentsLoadError.NotVoted -> stringResource(R.string.question_not_voted_message)
                        is CommentsLoadError.Failure -> error.message
                    },
                    onAnswer = if (state.isNotVoted) ({ showVoteSheet = true }) else null
                )
            }
        }
    }

    if (showVoteSheet) {
        VoteSheet(
            questionId = parent,
            onDismiss = { showVoteSheet = false },
            onVoted = {
                showVoteSheet = false
                viewModel.onVoted()
            },
            nav = nav
        )
    }
}

/** Question text strip above the comments (iOS `QuestionPreview`); tappable when [onClick] is given. */
@Composable
private fun QuestionPreview(text: String, onClick: (() -> Unit)?) {
    Box(modifier = Modifier.padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Sm)) {
        PastelCard(
            modifier = Modifier
                .fillMaxWidth()
                .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
            tone = ElekColors.BlueMist,
            padding = PaddingValues(ElekSpacing.Lg)
        ) {
            Text(
                text = text,
                style = MaterialTheme.typography.titleMedium,
                color = ElekColors.Ink
            )
        }
    }
}

@Composable
private fun LoadErrorOverlay(message: String, onAnswer: (() -> Unit)?) {
    Box(
        modifier = Modifier.fillMaxSize().background(ElekColors.Canvas.copy(alpha = 0.96f)),
        contentAlignment = Alignment.Center
    ) {
        PastelCard(
            modifier = Modifier.padding(horizontal = ElekSpacing.Xl),
            padding = PaddingValues(ElekSpacing.Xl)
        ) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(ElekSpacing.Lg)
            ) {
                Image(
                    painter = painterResource(R.drawable.img_wind),
                    contentDescription = null,
                    modifier = Modifier.size(56.dp)
                )
                Text(
                    text = message,
                    style = MaterialTheme.typography.headlineSmall,
                    color = ElekColors.Ink
                )
                if (onAnswer != null) {
                    RaisedButton(
                        title = stringResource(R.string.question_answer_button),
                        backgroundColor = ElekColors.Pink,
                        onClick = onAnswer,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }
    }
}
