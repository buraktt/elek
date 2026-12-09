package app.elek.elek.question

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.common.appViewModel
import app.elek.elek.data.HomeTab
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/**
 * A question with its answers, reactions and stats. In the tab ([embeddedInTab]) it shows the question chosen after
 * voting, the one shown before or the last answered question; otherwise it is a pushed screen with a back button.
 */
@Composable
fun QuestionScreen(questionId: String?, embeddedInTab: Boolean, nav: AppNavigator) {
    val container = LocalAppContainer.current
    val vm = appViewModel { c -> QuestionViewModel(c.api, c.navigationState, embeddedInTab) }
    val state by vm.state.collectAsStateWithLifecycle()
    val selectedTab by container.navigationState.selectedTab.collectAsStateWithLifecycle()
    var voteQuestionId by rememberSaveable { mutableStateOf<String?>(null) }
    var showMyQuestions by rememberSaveable { mutableStateOf(false) }
    val snackbar = remember { SnackbarHostState() }
    val initialQuestionId = remember { questionId }

    OnScreenAppear(if (embeddedInTab) HomeTab.QUESTION else null) { vm.onAppear(questionId) }
    LaunchedEffect(questionId) {
        if (questionId != null && questionId != initialQuestionId) vm.onAppear(questionId)
    }
    LaunchedEffect(state.actionError) {
        state.actionError?.let {
            snackbar.showSnackbar(it)
            vm.consumeActionError()
        }
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            if (embeddedInTab) {
                ElekScreenHeader(
                    title = stringResource(R.string.home_question_tab),
                    modifier = Modifier.statusBarsPadding(),
                    accent = ElekColors.Pink,
                    trailing = {
                        if (selectedTab == HomeTab.QUESTION) {
                            IconButton(onClick = { showMyQuestions = true }) {
                                Icon(
                                    imageVector = Icons.Filled.History,
                                    contentDescription = stringResource(R.string.my_questions_my_voted_questions_title),
                                    tint = ElekColors.PinkDeep
                                )
                            }
                        }
                    }
                )
            } else {
                // Pushed screen: the bar keeps the back arrow, the header owns the title.
                ElekTopBar(title = "", onBack = nav::back)
            }
        },
        snackbarHost = {
            SnackbarHost(snackbar) { data ->
                Snackbar(
                    snackbarData = data,
                    containerColor = ElekColors.PinkMist,
                    contentColor = ElekColors.Ink,
                    shape = RoundedCornerShape(ElekRadius.Card)
                )
            }
        }
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize()) {
            Column(modifier = Modifier.fillMaxSize()) {
                if (!embeddedInTab) {
                    ElekScreenHeader(
                        title = stringResource(R.string.home_question_tab),
                        accent = ElekColors.Pink
                    )
                }
                Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                    QuestionBody(
                        state = state,
                        nav = nav,
                        onLike = vm::like,
                        onDislike = vm::dislike,
                        onToggleFollow = vm::toggleFollow
                    )
                }
            }
            if (state.hasLoadError) {
                LoadErrorOverlay(
                    message = if (state.isNotVoted) stringResource(R.string.question_not_voted_message) else state.loadError.orEmpty(),
                    onAnswer = state.notVotedQuestionId?.let { id -> { voteQuestionId = id } },
                    onRetry = vm::load.takeIf { !state.isNotVoted }
                )
            }
        }
    }

    voteQuestionId?.let { id ->
        VoteSheet(questionId = id, onDismiss = { voteQuestionId = null }, onVoted = { vm.load() }, nav = nav)
    }
    if (showMyQuestions) {
        MyQuestionsSheet(
            onDismiss = { showMyQuestions = false },
            onSelectQuestion = { id ->
                showMyQuestions = false
                container.navigationState.setVotedQuestionId(id)
                container.navigationState.selectTab(HomeTab.QUESTION)
            }
        )
    }
}

@Composable
private fun QuestionBody(
    state: QuestionUiState,
    nav: AppNavigator,
    onLike: () -> Unit,
    onDislike: () -> Unit,
    onToggleFollow: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Lg)
    ) {
        val question = state.question
        if (question != null) {
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                CategoryTag(question.category)
            }
            QuestionContent(question, nav, onLike, onDislike, onToggleFollow)
        } else if (!state.hasLoadError) {
            Box(modifier = Modifier.fillMaxWidth().padding(ElekSpacing.Xxl), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = ElekColors.PinkDeep, strokeWidth = 3.dp)
            }
        }
    }
}

/** Pastel sheet over the whole screen when the question cannot be shown (iOS error overlay). */
@Composable
private fun LoadErrorOverlay(message: String, onAnswer: (() -> Unit)?, onRetry: (() -> Unit)?) {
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
                    colorFilter = ColorFilter.tint(ElekColors.InkFaint),
                    modifier = Modifier.size(56.dp)
                )
                Text(
                    text = message,
                    style = MaterialTheme.typography.headlineSmall,
                    color = ElekColors.Ink,
                    textAlign = TextAlign.Center
                )
                if (onAnswer != null) {
                    RaisedButton(
                        title = stringResource(R.string.question_answer_button),
                        backgroundColor = ElekColors.Pink,
                        onClick = onAnswer,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                if (onRetry != null) {
                    TextButton(onClick = onRetry) {
                        Text(
                            text = stringResource(R.string.common_retry),
                            style = MaterialTheme.typography.labelLarge,
                            color = ElekColors.PinkDeep
                        )
                    }
                }
            }
        }
    }
}
