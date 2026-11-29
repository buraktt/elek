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
import androidx.compose.ui.graphics.Color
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
import app.elek.elek.ui.theme.ElekColors
import kotlinx.coroutines.launch

private const val GRID_COLUMNS = 4
private val SelectedChoiceColor = Color(1f, 0.7f, 0.8f, 0.7f)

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

    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheetState) {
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
        Box(modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp), contentAlignment = Alignment.Center) {
            if (question != null) CategoryTag(question.category)
        }
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            when {
                state.isLoading -> CircularProgressIndicator(modifier = Modifier.padding(32.dp))

                state.badgeError != null ->
                    BadgeErrorView(state.badgeError.mustHave, state.badgeError.mustNotHave, nav, onNavigate = onLeave)

                state.errorMessage != null -> Text(state.errorMessage, color = ElekColors.Red)

                question != null -> {
                    Text(
                        text = question.text,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp)
                    )
                    Column(modifier = Modifier.fillMaxWidth()) {
                        question.choices.forEachIndexed { index, choice ->
                            ChoiceRow(choice, index + 1, state.selectedChoiceId == choice.id) { onSelect(choice.id) }
                        }
                    }
                }

                else -> Text(stringResource(R.string.questions_no_question_available))
            }
        }
        if (question != null) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surface)
                    .navigationBarsPadding()
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 20.dp)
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
            .padding(bottom = 4.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(if (selected) SelectedChoiceColor else MaterialTheme.colorScheme.surfaceVariant)
            .clickable(onClick = onClick)
            .padding(start = 12.dp, end = 12.dp, top = 12.dp, bottom = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = choice.text, fontSize = 14.sp, modifier = Modifier.weight(1f))
        NumberCircle(number, filled = selected, size = 22.dp, fontSize = 12.sp)
    }
}

/** Outlined (or filled when selected) blue circle with a number, like the SF symbol `N.circle`. */
@Composable
private fun NumberCircle(number: Int, filled: Boolean, size: Dp, fontSize: TextUnit) {
    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .background(if (filled) ElekColors.Blue else Color.Transparent)
            .border(1.5.dp, ElekColors.Blue, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = number.toString(),
            fontSize = fontSize,
            fontWeight = FontWeight.SemiBold,
            color = if (filled) Color.White else ElekColors.Blue
        )
    }
}

@Composable
private fun ChoicesGrid(choices: List<Choice>, selectedChoiceId: String?, onSelect: (String) -> Unit) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        choices.withIndex().chunked(GRID_COLUMNS).forEach { row ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterHorizontally)
            ) {
                row.forEach { (index, choice) ->
                    val selected = selectedChoiceId == choice.id
                    Box(
                        modifier = Modifier
                            .size(50.dp)
                            .clip(CircleShape)
                            .background(if (selected) ElekColors.Blue else ElekColors.Gray.copy(alpha = 0.2f))
                            .clickable { onSelect(choice.id) },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = (index + 1).toString(),
                            fontSize = 18.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (selected) Color.White else MaterialTheme.colorScheme.onSurface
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
        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        ActionPill(stringResource(R.string.questions_skip), ElekColors.Gray, enabled = true, onClick = onSkip)
        ActionPill(
            stringResource(R.string.common_submit),
            if (submitEnabled) ElekColors.Blue else ElekColors.Gray,
            enabled = submitEnabled,
            onClick = onSubmit
        )
    }
}

@Composable
private fun ActionPill(label: String, color: Color, enabled: Boolean, onClick: () -> Unit) {
    Text(
        text = label,
        color = Color.White,
        fontSize = 16.sp,
        modifier = Modifier
            .clip(RoundedCornerShape(16.dp))
            .background(color)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp)
    )
}
