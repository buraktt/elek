package app.elek.elek.question

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.History
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.common.appViewModel
import app.elek.elek.data.HomeTab
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.theme.ElekColors

/**
 * A question with its answers, reactions and stats. In the tab ([embeddedInTab]) it shows the question chosen after
 * voting, the one shown before or the last answered question; otherwise it is a pushed screen with a back button.
 */
@OptIn(ExperimentalMaterial3Api::class)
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
        topBar = {
            CenterAlignedTopAppBar(
                title = { state.question?.let { CategoryTag(it.category) } },
                navigationIcon = {
                    if (!embeddedInTab) {
                        IconButton(onClick = nav::back) {
                            Icon(Icons.Filled.ArrowBack, contentDescription = stringResource(R.string.common_back))
                        }
                    }
                },
                actions = {
                    if (embeddedInTab && selectedTab == HomeTab.QUESTION) {
                        IconButton(onClick = { showMyQuestions = true }) {
                            Icon(
                                Icons.Filled.History,
                                contentDescription = stringResource(R.string.questions_my_votes),
                                tint = ElekColors.Blue
                            )
                        }
                    }
                }
            )
        },
        snackbarHost = { SnackbarHost(snackbar) }
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize()) {
            QuestionBody(
                state = state,
                nav = nav,
                onLike = vm::like,
                onDislike = vm::dislike,
                onToggleFollow = vm::toggleFollow
            )
            if (state.hasLoadError) {
                LoadErrorOverlay(
                    message = if (state.isNotVoted) stringResource(R.string.questions_not_voted) else state.loadError.orEmpty(),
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
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp)
    ) {
        val question = state.question
        if (question != null) {
            QuestionContent(question, nav, onLike, onDislike, onToggleFollow)
        } else if (!state.hasLoadError) {
            Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
        }
    }
}

/** Card over the whole screen when the question cannot be shown (iOS error overlay). */
@Composable
private fun LoadErrorOverlay(message: String, onAnswer: (() -> Unit)?, onRetry: (() -> Unit)?) {
    Box(
        modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background.copy(alpha = 0.95f)),
        contentAlignment = Alignment.Center
    ) {
        val shape = RoundedCornerShape(24.dp)
        Column(
            modifier = Modifier
                .padding(horizontal = 24.dp)
                .shadow(8.dp, shape)
                .background(MaterialTheme.colorScheme.surfaceVariant, shape)
                .padding(32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(20.dp)
        ) {
            Image(
                painter = painterResource(R.drawable.img_wind),
                contentDescription = null,
                colorFilter = ColorFilter.tint(ElekColors.Gray3),
                modifier = Modifier.size(80.dp)
            )
            Text(
                text = message,
                fontSize = 18.sp,
                fontWeight = FontWeight.Medium,
                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f),
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 32.dp)
            )
            if (onAnswer != null) {
                Text(
                    text = stringResource(R.string.questions_answer_button),
                    color = Color.White,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .shadow(8.dp, RoundedCornerShape(16.dp), ambientColor = ElekColors.Blue, spotColor = ElekColors.Blue)
                        .clip(RoundedCornerShape(16.dp))
                        .background(ElekColors.Blue)
                        .clickable(onClick = onAnswer)
                        .padding(horizontal = 32.dp, vertical = 14.dp)
                )
            }
            if (onRetry != null) {
                TextButton(onClick = onRetry) { Text(stringResource(R.string.common_retry)) }
            }
        }
    }
}
