package app.elek.elek.onboarding

import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.auth.asString
import app.elek.elek.common.appViewModel
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar
import app.elek.elek.ui.components.ErrorWithRetry
import app.elek.elek.ui.components.LoadingView
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors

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
        topBar = {
            ElekTopBar(title = stringResource(R.string.main_categories_title), onBack = if (isOnboarding) null else nav::back)
        }
    ) { padding ->
        when {
            state.isLoading -> LoadingView(Modifier.padding(padding))

            state.loadError != null -> ErrorWithRetry(
                message = state.loadError.orEmpty(),
                onRetry = vm::loadCategories,
                modifier = Modifier.padding(padding)
            )

            else -> LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(state.categories, key = { it.id }) { category ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(text = category.label, modifier = Modifier.weight(1f))
                        Switch(checked = category.id in state.selectedIds, onCheckedChange = { vm.toggle(category.id, it) })
                    }
                }
                item {
                    Column(modifier = Modifier.fillMaxWidth().padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        state.submitError?.let { Text(text = it.asString(), color = MaterialTheme.colorScheme.error) }
                        RaisedButton(
                            title = stringResource(if (state.isSubmitting) R.string.common_submitting else R.string.common_submit),
                            backgroundColor = ElekColors.Blue,
                            onClick = vm::submit,
                            enabled = !state.isSubmitting,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }
    }
}
