package app.elek.elek.app

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material.icons.filled.Checklist
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.ListAlt
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.chat.ChatScreen
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.data.HomeTab
import app.elek.elek.feed.FeedScreen
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.people.PeopleScreen
import app.elek.elek.profile.AccountScreen
import app.elek.elek.question.QuestionScreen
import app.elek.elek.question.VoteSheet
import app.elek.elek.ui.theme.ElekColors

private data class TabSpec(val tab: HomeTab, val icon: ImageVector, val label: Int)

private val tabs = listOf(
    TabSpec(HomeTab.FEED, Icons.Filled.ListAlt, R.string.home_tab_feed),
    TabSpec(HomeTab.QUESTION, Icons.Filled.HelpOutline, R.string.home_tab_question),
    TabSpec(HomeTab.CHAT, Icons.Filled.ChatBubbleOutline, R.string.home_tab_chat),
    TabSpec(HomeTab.ACCOUNT, Icons.Filled.AccountCircle, R.string.common_account),
    TabSpec(HomeTab.PEOPLE, Icons.Filled.Groups, R.string.common_people)
)

/** Tabs plus the floating vote button (iOS `HomeScreen`). */
@Composable
fun HomeScreen(onLoggedOut: () -> Unit, nav: AppNavigator) {
    val container = LocalAppContainer.current
    val navigationState = container.navigationState
    val selected by navigationState.selectedTab.collectAsStateWithLifecycle()
    val votedQuestionId by navigationState.votedQuestionId.collectAsStateWithLifecycle()
    var showVote by rememberSaveable { mutableStateOf(false) }

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = {
            NavigationBar {
                tabs.forEach { spec ->
                    NavigationBarItem(
                        selected = selected == spec.tab,
                        onClick = { navigationState.selectTab(spec.tab) },
                        icon = { Icon(spec.icon, contentDescription = null) },
                        label = { Text(stringResource(spec.label), maxLines = 1, overflow = TextOverflow.Ellipsis) }
                    )
                }
            }
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showVote = true },
                containerColor = ElekColors.Blue,
                contentColor = androidx.compose.ui.graphics.Color.White
            ) {
                Icon(Icons.Filled.Checklist, contentDescription = stringResource(R.string.app_vote))
            }
        }
    ) { padding ->
        TabContent(selected, votedQuestionId, onLoggedOut, nav, padding)
    }

    if (showVote) {
        VoteSheet(
            questionId = null,
            onDismiss = { showVote = false },
            onVoted = { questionId ->
                navigationState.setVotedQuestionId(questionId)
                navigationState.selectTab(HomeTab.QUESTION)
            },
            nav = nav
        )
    }
}

@Composable
private fun TabContent(
    selected: HomeTab,
    votedQuestionId: String?,
    onLoggedOut: () -> Unit,
    nav: AppNavigator,
    padding: PaddingValues
) {
    val modifier = Modifier.padding(padding)
    androidx.compose.foundation.layout.Box(modifier) {
        when (selected) {
            HomeTab.FEED -> FeedScreen(nav)
            HomeTab.QUESTION -> QuestionScreen(questionId = votedQuestionId, embeddedInTab = true, nav = nav)
            HomeTab.CHAT -> ChatScreen(nav)
            HomeTab.ACCOUNT -> AccountScreen(onLoggedOut = onLoggedOut, nav = nav)
            HomeTab.PEOPLE -> PeopleScreen(nav)
        }
    }
}
