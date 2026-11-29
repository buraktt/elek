package app.elek.elek.common

import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewmodel.compose.viewModel

/** The app container for composables; provided once in `ElekApp`. */
val LocalAppContainer = staticCompositionLocalOf<AppContainer> { error("AppContainer not provided") }

/**
 * Creates a ViewModel scoped to the current navigation entry.
 *
 * ```
 * val vm = appViewModel { c -> FeedViewModel(c.api) }
 * ```
 * Pass `key` when the same screen shows different content for different arguments inside one
 * ViewModelStoreOwner (for example a pager); navigation destinations already have their own owner.
 */
@Composable
inline fun <reified VM : ViewModel> appViewModel(key: String? = null, crossinline builder: (AppContainer) -> VM): VM {
    val container = LocalAppContainer.current
    val factory = object : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T = builder(container) as T
    }
    return viewModel(key = key, factory = factory)
}
