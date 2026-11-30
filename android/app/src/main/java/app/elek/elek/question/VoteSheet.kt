package app.elek.elek.question

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.Choice
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.BadgeErrorView
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import kotlinx.coroutines.launch

private const val GRID_COLUMNS = 4

/**
 * Bottom sheet to answer a question (iOS `VoteScreen`). It loads [questionId] for voting, or the next unanswered
 * question when it is null, and lets the user skip to another one. After a successful vote [onVoted] receives
 * the voted question id, then the sheet closes through [onDismiss]. Show it conditionally: `if (show) VoteSheet(...)`.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VoteSheet(questionId: String?, onDismiss: () -> Unit, onVoted: (String) -> Unit, nav: AppNavigator) {
    val vm = appViewModel { c -> VoteViewModel(c.api) }
    val state by vm.state.collectAsStateWithLifecycle()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val scope = rememberCoroutineScope()
    val close: () -> Unit = { scope.launch { sheetState.hide() }.invokeOnCompletion { onDismiss() } }

    LaunchedEffect(questionId) { vm.start(questionId) }
    DisposableEffect(Unit) { onDispose { vm.reset() } }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = ElekColors.Surface
    ) {
        VoteContent(
            state = state,
            nav = nav,
            onSelect = vm::select,
            onSkip = vm::skip,
            onSubmit = {
                vm.submit { id ->
                    onVoted(id)
                    close()
                }
            },
            onLeave = close
        )
    }
}

@Composable
private fun VoteContent(
    state: VoteUiState,
    nav: AppNavigator,
    onSelect: (String) -> Unit,
    onSkip: () -> Unit,
    onSubmit: () -> Unit,
    onLeave: () -> Unit
) {
    val question = state.question
    Column(modifier = Modifier.fillMaxHeight(0.94f).fillMaxWidth()) {
        Box(modifier = Modifier.fillMaxWidth().padding(bottom = ElekSpacing.Sm), contentAlignment = Alignment.Center) {
            if (question != null) CategoryTag(question.category)
        }
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(ElekSpacing.Lg),
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Lg),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            when {
                state.isLoading -> CircularProgressIndicator(
                    color = ElekColors.PinkDeep,
                    strokeWidth = 3.dp,
                    modifier = Modifier.padding(ElekSpacing.Xxl)
                )

                state.badgeError != null ->
                    BadgeErrorView(state.badgeError.mustHave, state.badgeError.mustNotHave, nav, onNavigate = onLeave)

                state.errorMessage != null -> Text(
                    text = state.errorMessage,
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.Error
                )

                question != null -> {
                    Text(
                        text = question.text,
                        style = MaterialTheme.typography.titleLarge,
                        textAlign = TextAlign.Center,
                        color = ElekColors.Ink,
                        modifier = Modifier.fillMaxWidth().padding(bottom = ElekSpacing.Sm)
                    )
                    Column(modifier = Modifier.fillMaxWidth()) {
                        question.choices.forEachIndexed { index, choice ->
                            ChoiceRow(choice, index + 1, state.selectedChoiceId == choice.id) { onSelect(choice.id) }
                        }
                    }
                }

                else -> Text(
                    text = stringResource(R.string.questions_no_question_available),
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.InkSoft
                )
            }
        }
        if (question != null) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(ElekColors.Surface)
                    .navigationBarsPadding()
                    .padding(horizontal = ElekSpacing.Lg)
                    .padding(bottom = ElekSpacing.Xl)
            ) {
                if (question.choices.isNotEmpty()) {
                    ChoicesGrid(question.choices, state.selectedChoiceId, onSelect)
                }
                VoteActions(onSkip, onSubmit, submitEnabled = state.selectedChoiceId != null && !state.isSubmitting)
            }
        }
    }
}

@Composable
private fun ChoiceRow(choice: Choice, number: Int, selected: Boolean, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(bottom = ElekSpacing.Xs)
            .clip(RoundedCornerShape(ElekRadius.Card))
            .background(if (selected) ElekColors.PinkMist else ElekColors.SurfaceMuted)
            .clickable(onClick = onClick)
            .padding(ElekSpacing.Md),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
    ) {
        Text(
            text = choice.text,
            style = MaterialTheme.typography.bodyLarge,
            color = ElekColors.Ink,
            modifier = Modifier.weight(1f)
        )
        NumberCircle(number, filled = selected, size = 22.dp, fontSize = 12.sp)
    }
}

/** Outlined blue circle with a number that turns pink when selected, like the SF symbol `N.circle`. */
@Composable
private fun NumberCircle(number: Int, filled: Boolean, size: Dp, fontSize: TextUnit) {
    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .background(if (filled) ElekColors.Pink else ElekColors.Surface)
            .border(1.5.dp, if (filled) ElekColors.Pink else ElekColors.Blue, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = number.toString(),
            fontSize = fontSize,
            fontWeight = FontWeight.SemiBold,
            color = if (filled) ElekColors.Ink else ElekColors.BlueDeep
        )
    }
}

@Composable
private fun ChoicesGrid(choices: List<Choice>, selectedChoiceId: String?, onSelect: (String) -> Unit) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(vertical = ElekSpacing.Sm),
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
    ) {
        choices.withIndex().chunked(GRID_COLUMNS).forEach { row ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Lg, Alignment.CenterHorizontally)
            ) {
                row.forEach { (index, choice) ->
                    val selected = selectedChoiceId == choice.id
                    Box(
                        modifier = Modifier
                            .size(50.dp)
                            .clip(CircleShape)
                            .background(if (selected) ElekColors.Pink else ElekColors.SurfaceMuted)
                            .border(1.dp, if (selected) ElekColors.Pink else ElekColors.Hairline, CircleShape)
                            .clickable { onSelect(choice.id) },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = (index + 1).toString(),
                            style = MaterialTheme.typography.titleMedium,
                            color = if (selected) ElekColors.Ink else ElekColors.InkSoft
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun VoteActions(onSkip: () -> Unit, onSubmit: () -> Unit, submitEnabled: Boolean) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = ElekSpacing.Sm),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        RaisedButton(
            title = stringResource(R.string.questions_skip),
            backgroundColor = ElekColors.Blue,
            onClick = onSkip
        )
        RaisedButton(
            title = stringResource(R.string.common_submit),
            backgroundColor = ElekColors.Pink,
            onClick = onSubmit,
            enabled = submitEnabled
        )
    }
}
