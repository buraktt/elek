package app.elek.elek.app

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material.icons.filled.Checklist
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.ListAlt
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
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
import app.elek.elek.ui.components.PastelDivider
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

private data class TabSpec(val tab: HomeTab, val icon: ImageVector, val label: Int)

/** Tab order and labels of both clients, see `.agents/docs/design.md`. */
private val tabs = listOf(
    TabSpec(HomeTab.FEED, Icons.Filled.ListAlt, R.string.home_home_tab),
    TabSpec(HomeTab.QUESTION, Icons.Filled.HelpOutline, R.string.home_question_tab),
    TabSpec(HomeTab.CHAT, Icons.Filled.ChatBubbleOutline, R.string.home_chat_tab),
    TabSpec(HomeTab.PEOPLE, Icons.Filled.Groups, R.string.common_people),
    TabSpec(HomeTab.ACCOUNT, Icons.Filled.AccountCircle, R.string.common_account)
)

/** Tabs, the pastel navigation bar and the floating vote action (iOS `HomeScreen`). */
@Composable
fun HomeScreen(onLoggedOut: () -> Unit, nav: AppNavigator) {
    val container = LocalAppContainer.current
    val navigationState = container.navigationState
    val selected by navigationState.selectedTab.collectAsStateWithLifecycle()
    val votedQuestionId by navigationState.votedQuestionId.collectAsStateWithLifecycle()
    var showVote by rememberSaveable { mutableStateOf(false) }

    Scaffold(
        containerColor = Color.Transparent,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = {
            PastelNavigationBar(selected = selected, onSelect = navigationState::selectTab)
        },
        floatingActionButton = {
            VoteActionButton(onClick = { showVote = true })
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
private fun PastelNavigationBar(selected: HomeTab, onSelect: (HomeTab) -> Unit) {
    Column(modifier = Modifier.fillMaxWidth().background(ElekColors.Surface)) {
        PastelDivider()
        NavigationBar(containerColor = ElekColors.Surface, tonalElevation = 0.dp) {
            tabs.forEach { spec ->
                NavigationBarItem(
                    selected = selected == spec.tab,
                    onClick = { onSelect(spec.tab) },
                    icon = { Icon(spec.icon, contentDescription = null) },
                    label = { Text(stringResource(spec.label), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = ElekColors.PinkDeep,
                        selectedTextColor = ElekColors.PinkDeep,
                        indicatorColor = ElekColors.PinkSoft,
                        unselectedIconColor = ElekColors.InkFaint,
                        unselectedTextColor = ElekColors.InkFaint
                    )
                )
            }
        }
    }
}

/** The flat vote action floating above the tab bar on every tab. */
@Composable
private fun VoteActionButton(onClick: () -> Unit) {
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    Row(
        modifier = Modifier
            .scale(if (pressed) 0.96f else 1f)
            .clip(RoundedCornerShape(ElekRadius.Pill))
            .background(if (pressed) ElekColors.Pink.copy(alpha = 0.88f) else ElekColors.Pink)
            .clickable(interactionSource = interaction, indication = null, onClick = onClick)
            .padding(horizontal = ElekSpacing.Xl, vertical = ElekSpacing.Md + 2.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            Icons.Filled.Checklist,
            contentDescription = null,
            tint = ElekColors.Ink,
            modifier = Modifier.size(20.dp)
        )
        Spacer(Modifier.width(ElekSpacing.Sm))
        Text(
            text = stringResource(R.string.common_vote),
            color = ElekColors.Ink,
            style = MaterialTheme.typography.labelLarge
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
    Box(modifier) {
        when (selected) {
            HomeTab.FEED -> FeedScreen(nav)
            HomeTab.QUESTION -> QuestionScreen(questionId = votedQuestionId, embeddedInTab = true, nav = nav)
            HomeTab.CHAT -> ChatScreen(nav)
            HomeTab.PEOPLE -> PeopleScreen(nav)
            HomeTab.ACCOUNT -> AccountScreen(onLoggedOut = onLoggedOut, nav = nav)
        }
    }
}
