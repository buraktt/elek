package app.elek.elek.auth

import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource

/** A message a ViewModel can emit without holding a Context: either a string resource or server text. */
sealed interface UiMessage {
    data class Res(@StringRes val id: Int) : UiMessage
    data class Text(val value: String) : UiMessage
}

@Composable
fun UiMessage.asString(): String = when (this) {
    is UiMessage.Res -> stringResource(id)
    is UiMessage.Text -> value
}
