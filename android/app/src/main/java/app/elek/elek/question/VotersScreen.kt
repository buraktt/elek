package app.elek.elek.question

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.Voter
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.LoadingView
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.PastelPill
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

/** The people who picked [choice] of [question] (iOS `VotersScreen`); a row opens the voter's profile. */
@Composable
fun VotersScreen(choiceId: String, question: String, choice: String, nav: AppNavigator) {
    val vm = appViewModel { c -> VotersViewModel(c.api, choiceId) }
    val state by vm.state.collectAsStateWithLifecycle()

    Scaffold(
        containerColor = Color.Transparent,
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        topBar = { ElekTopBar(title = "", onBack = nav::back) }
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            ElekScreenHeader(
                title = stringResource(R.string.questions_voters_title),
                accent = ElekColors.Blue
            )
            QuestionPreview(
                questionText = question,
                choiceText = choice,
                modifier = Modifier.padding(horizontal = ElekSpacing.Lg).padding(bottom = ElekSpacing.Md)
            )
            when {
                state.isLoading -> LoadingView()

                state.errorMessage != null -> Text(
                    text = state.errorMessage.orEmpty(),
                    style = MaterialTheme.typography.bodyMedium,
                    color = ElekColors.Error,
                    modifier = Modifier.padding(ElekSpacing.Lg)
                )

                else -> LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Sm),
                    verticalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
                ) {
                    items(state.voters, key = { it.id }) { voter ->
                        VoterRow(voter, onClick = { nav.toProfile(voter.id) })
                    }
                }
            }
        }
    }
}

@Composable
private fun VoterRow(voter: Voter, onClick: () -> Unit) {
    PastelCard(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        padding = PaddingValues(ElekSpacing.Lg)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md)
        ) {
            ProfileImage(imageUrl = voter.profileImage, size = 40.dp, useThumbnail = true)
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xs)) {
                Text(
                    text = voter.name,
                    style = MaterialTheme.typography.titleMedium,
                    color = ElekColors.Ink
                )
                PastelPill(
                    text = stringResource(R.string.questions_age, voter.age),
                    tone = ElekColors.BlueSoft
                )
            }
        }
    }
}
