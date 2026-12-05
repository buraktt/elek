package app.elek.elek.onboarding

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.auth.asString
import app.elek.elek.common.appViewModel
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.ErrorWithRetry
import app.elek.elek.ui.components.LoadingView
import app.elek.elek.ui.components.PastelIconBadge
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/**
 * Category picker. In onboarding the user state change moves the shell on; when pushed from settings
 * ([isOnboarding] false) it has a back button and returns after saving.
 */
@Composable
fun CategorySelectionScreen(isOnboarding: Boolean, nav: AppNavigator) {
    val vm = appViewModel { c -> CategorySelectionViewModel(c.api, c.userStore, c.categoryStore, isOnboarding) }
    val state by vm.state.collectAsStateWithLifecycle()

    LaunchedEffect(vm) {
        vm.saved.collect { if (!isOnboarding) nav.back() }
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = { if (!isOnboarding) ElekTopBar(title = "", onBack = nav::back) }
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            ElekScreenHeader(
                title = stringResource(R.string.main_categories_title),
                accent = ElekColors.Pink
            )
            Categories(
                state = state,
                vm = vm
            )
        }
    }
}

@Composable
private fun Categories(state: CategorySelectionUiState, vm: CategorySelectionViewModel) {
    when {
        state.isLoading -> LoadingView()

        state.loadError != null -> ErrorWithRetry(
            message = state.loadError.orEmpty(),
            onRetry = vm::loadCategories
        )

        else -> LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)
        ) {
            itemsIndexed(state.categories, key = { _, category -> category.id }) { index, category ->
                CategoryChoice(
                    label = category.label,
                    selected = category.id in state.selectedIds,
                    accent = if (index % 2 == 0) ElekColors.Pink else ElekColors.Blue,
                    onSelect = { checked -> vm.toggle(category.id, checked) }
                )
            }
            item {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(top = ElekSpacing.Lg),
                    verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)
                ) {
                    state.submitError?.let {
                        Text(
                            text = it.asString(),
                            style = MaterialTheme.typography.bodySmall,
                            color = ElekColors.Error
                        )
                    }
                    RaisedButton(
                        title = stringResource(
                            if (state.isSubmitting) R.string.common_submitting else R.string.common_submit
                        ),
                        backgroundColor = ElekColors.Pink,
                        onClick = vm::submit,
                        enabled = !state.isSubmitting,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }
    }
}

/**
 * One category as a pastel chip-row: a pink fill with ink text while selected, otherwise the plain
 * surface with a hairline border and the alternating pink / blue accent of the list.
 */
@Composable
private fun CategoryChoice(
    label: String,
    selected: Boolean,
    accent: Color,
    onSelect: (Boolean) -> Unit
) {
    val shape = RoundedCornerShape(ElekRadius.Card)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(if (selected) ElekColors.PinkMist else ElekColors.Surface)
            .border(1.dp, if (selected) ElekColors.Pink else ElekColors.Hairline, shape)
            .selectable(selected = selected, role = Role.Checkbox, onClick = { onSelect(!selected) })
            .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md),
        verticalAlignment = Alignment.CenterVertically
    ) {
        PastelIconBadge(icon = Icons.Filled.Category, tone = if (selected) ElekColors.PinkSoft else accent)
        Text(
            text = label,
            style = MaterialTheme.typography.titleMedium,
            color = ElekColors.Ink,
            modifier = Modifier.weight(1f)
        )
        SelectionMark(selected = selected, accent = accent)
    }
}

/** Filled ink check on the pink selection, an accent outline while the category is still unselected. */
@Composable
private fun SelectionMark(selected: Boolean, accent: Color) {
    Box(
        modifier = Modifier
            .size(24.dp)
            .clip(CircleShape)
            .background(if (selected) ElekColors.Pink else Color.Transparent)
            .border(1.5.dp, if (selected) ElekColors.Pink else accent, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        if (selected) {
            Icon(
                imageVector = Icons.Filled.Check,
                contentDescription = null,
                tint = ElekColors.Ink,
                modifier = Modifier.size(16.dp)
            )
        }
    }
}
