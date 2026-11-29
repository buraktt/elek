package app.elek.elek.question

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Divider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.data.Voter
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.ProfileImage
import app.elek.elek.ui.theme.ElekColors

/** The people who picked [choice] of [question] (iOS `VotersScreen`); a row opens the voter's profile. */
@Composable
fun VotersScreen(choiceId: String, question: String, choice: String, nav: AppNavigator) {
    val vm = appViewModel { c -> VotersViewModel(c.api, choiceId) }
    val state by vm.state.collectAsStateWithLifecycle()

    Scaffold(topBar = { ElekTopBar(title = stringResource(R.string.questions_voters_title), onBack = nav::back) }) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            QuestionPreview(questionText = question, choiceText = choice)
            when {
                state.isLoading -> Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }

                state.errorMessage != null -> Text(
                    text = state.errorMessage.orEmpty(),
                    color = ElekColors.Red,
                    modifier = Modifier.padding(16.dp)
                )

                else -> LazyColumn(modifier = Modifier.fillMaxSize()) {
                    items(state.voters, key = { it.id }) { voter ->
                        VoterRow(voter, onClick = { nav.toProfile(voter.id) })
                        Divider()
                    }
                }
            }
        }
    }
}

@Composable
private fun VoterRow(voter: Voter, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surfaceVariant)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        ProfileImage(imageUrl = voter.profileImage, size = 40.dp, useThumbnail = true)
        Column {
            Text(text = voter.name, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
            Text(text = stringResource(R.string.questions_age, voter.age), fontSize = 15.sp)
        }
    }
}
