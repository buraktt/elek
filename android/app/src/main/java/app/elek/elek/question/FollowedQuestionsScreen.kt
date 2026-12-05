package app.elek.elek.question

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.DismissDirection
import androidx.compose.material3.DismissValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SwipeToDismiss
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDismissState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.FollowedQuestion
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/** The questions the user follows; swipe a row to unfollow it (iOS `FollowedQuestionsScreen`). */
@Composable
fun FollowedQuestionsScreen(nav: AppNavigator) {
    val vm = appViewModel { c -> FollowedQuestionsViewModel(c.api) }
    val state by vm.state.collectAsStateWithLifecycle()
    LaunchedEffect(Unit) { vm.loadIfEmpty() }

    Scaffold(
        containerColor = Color.Transparent,
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        topBar = { ElekTopBar(title = "", onBack = nav::back) }
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            ElekScreenHeader(
                title = stringResource(R.string.questions_followed_title),
                accent = ElekColors.Lilac
            )
            RefreshBox(
                isRefreshing = state.isRefreshing,
                onRefresh = vm::refresh,
                modifier = Modifier.weight(1f).fillMaxWidth()
            ) {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Sm),
                    verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
                ) {
                    items(state.questions, key = { it.id }) { question ->
                        FollowedQuestionRow(
                            question = question,
                            onClick = { nav.toQuestion(question.questionId) },
                            onUnfollow = { vm.unfollow(question.questionId) }
                        )
                        if (question.id == state.questions.last().id) LaunchedEffect(question.id) { vm.loadMore() }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FollowedQuestionRow(question: FollowedQuestion, onClick: () -> Unit, onUnfollow: () -> Unit) {
    val dismissState = rememberDismissState(
        confirmValueChange = { value ->
            if (value == DismissValue.DismissedToStart) onUnfollow()
            false
        }
    )
    SwipeToDismiss(
        state = dismissState,
        directions = setOf(DismissDirection.EndToStart),
        background = {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .clip(RoundedCornerShape(ElekRadius.Card))
                    .background(ElekColors.PeachMist)
                    .padding(horizontal = ElekSpacing.Xl),
                contentAlignment = Alignment.CenterEnd
            ) {
                Icon(
                    imageVector = Icons.Filled.Delete,
                    contentDescription = stringResource(R.string.common_unfollow),
                    tint = ElekColors.PeachDeep
                )
            }
        },
        dismissContent = {
            PastelCard(
                modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
                padding = PaddingValues(ElekSpacing.Lg)
            ) {
                Text(
                    text = question.text,
                    style = MaterialTheme.typography.titleMedium,
                    color = ElekColors.Ink
                )
            }
        }
    )
}
