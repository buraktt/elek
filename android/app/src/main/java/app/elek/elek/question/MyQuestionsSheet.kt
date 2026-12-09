package app.elek.elek.question

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.Vote
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

/** Sheet listing the questions the user answered (iOS `MyQuestionsScreen`); picking one calls [onSelectQuestion]. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyQuestionsSheet(onDismiss: () -> Unit, onSelectQuestion: (String) -> Unit) {
    val vm = appViewModel { c -> MyQuestionsViewModel(c.api) }
    val state by vm.state.collectAsStateWithLifecycle()
    LaunchedEffect(Unit) { vm.loadIfEmpty() }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = ElekColors.Surface
    ) {
        Column(modifier = Modifier.fillMaxHeight(0.94f)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(start = ElekSpacing.Xl, end = ElekSpacing.Sm),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.my_questions_my_voted_questions_title),
                        style = MaterialTheme.typography.headlineSmall,
                        color = ElekColors.Ink
                    )
                    Spacer(Modifier.height(ElekSpacing.Xs))
                    Box(
                        modifier = Modifier
                            .width(24.dp)
                            .height(3.dp)
                            .clip(RoundedCornerShape(2.dp))
                            .background(ElekColors.Pink)
                    )
                }
                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = Icons.Filled.Close,
                        contentDescription = stringResource(R.string.common_close),
                        tint = ElekColors.InkSoft
                    )
                }
            }
            RefreshBox(isRefreshing = state.isRefreshing, onRefresh = vm::refresh, modifier = Modifier.weight(1f).fillMaxWidth()) {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Sm),
                    verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
                ) {
                    items(state.votes, key = { it.id }) { vote ->
                        VoteRow(vote, onClick = { onSelectQuestion(vote.questionId) })
                        if (vote.id == state.votes.last().id) LaunchedEffect(vote.id) { vm.loadMore() }
                    }
                }
            }
        }
    }
}

@Composable
private fun VoteRow(vote: Vote, onClick: () -> Unit) {
    PastelCard(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        padding = PaddingValues(ElekSpacing.Lg)
    ) {
        Text(
            text = vote.question,
            style = MaterialTheme.typography.titleMedium,
            color = ElekColors.Ink
        )
        Text(
            text = vote.choice,
            style = MaterialTheme.typography.bodyMedium,
            color = ElekColors.InkSoft
        )
    }
}
