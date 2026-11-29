package app.elek.elek.question

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.data.HomeTab
import kotlinx.coroutines.flow.drop

/**
 * Calls [onAppear] like SwiftUI's `onAppear`: whenever the screen enters the composition or its lifecycle resumes
 * (for example when coming back from a pushed screen) and, for tab content, when [tab] gets selected.
 */
@Composable
internal fun OnScreenAppear(tab: HomeTab?, onAppear: () -> Unit) {
    val current = rememberUpdatedState(onAppear)
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    DisposableEffect(lifecycle) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) current.value()
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }
    if (tab != null) {
        val selectedTab = LocalAppContainer.current.navigationState.selectedTab
        LaunchedEffect(selectedTab) {
            selectedTab.drop(1).collect { if (it == tab) current.value() }
        }
    }
}
