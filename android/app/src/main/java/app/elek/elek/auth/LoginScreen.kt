package app.elek.elek.auth

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.BuildConfig
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import app.elek.elek.ui.theme.elekCanvas

/** Google login. Calls [onLoginSuccess] once tokens are stored; the shell then fetches the user. */
@Composable
fun LoginScreen(onLoginSuccess: () -> Unit) {
    val vm = appViewModel { c -> LoginViewModel(c.api, c.tokenStorage, BuildConfig.GOOGLE_WEB_CLIENT_ID) }
    val state by vm.state.collectAsStateWithLifecycle()
    val context = LocalContext.current

    LaunchedEffect(vm) { vm.loggedIn.collect { onLoginSuccess() } }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .elekCanvas()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Xxl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xl, Alignment.CenterVertically)
    ) {
        LoginMark()
        Text(
            text = stringResource(R.string.main_login_welcome),
            style = MaterialTheme.typography.displayLarge,
            color = ElekColors.Ink
        )
        Box(
            modifier = Modifier
                .width(28.dp)
                .height(3.dp)
                .clip(RoundedCornerShape(2.dp))
                .background(ElekColors.Pink)
        )
        // The sign-in button sits directly on the canvas, full width.
        GoogleButton(
            enabled = !state.isLoading,
            onClick = {
                vm.signInWithGoogle { clientId -> requestGoogleIdToken(context, clientId) }
            }
        )
        state.errorMessage?.let {
            Text(
                text = it.asString(),
                style = MaterialTheme.typography.bodySmall,
                color = ElekColors.Error,
                modifier = Modifier.fillMaxWidth()
            )
        }
        if (state.isLoading) CircularProgressIndicator(color = ElekColors.PinkDeep, strokeWidth = 2.dp, modifier = Modifier.size(24.dp))
    }
}

/** The app mark, flat on the canvas: no ring, no decoration under the oversized wordmark. */
@Composable
private fun LoginMark() {
    Image(
        painter = painterResource(R.drawable.img_elek),
        contentDescription = null,
        modifier = Modifier.size(104.dp)
    )
}

/** Surface fill with a hairline border, directly on the canvas. */
@Composable
private fun GoogleButton(enabled: Boolean, onClick: () -> Unit) {
    val shape = RoundedCornerShape(ElekRadius.Button)
    val labelColor = if (enabled) ElekColors.Ink else ElekColors.InkFaint
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(52.dp)
            .clip(shape)
            .background(ElekColors.Surface)
            .border(1.dp, ElekColors.Hairline, shape)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .padding(horizontal = ElekSpacing.Lg),
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = "G",
            color = if (enabled) ElekColors.PinkDeep else ElekColors.InkFaint,
            style = MaterialTheme.typography.labelLarge
        )
        Text(
            text = stringResource(R.string.main_login_google_button),
            color = labelColor,
            style = MaterialTheme.typography.labelLarge
        )
    }
}
