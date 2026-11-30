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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.BuildConfig
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import app.elek.elek.ui.theme.elekCanvas

/** Email / Google login. Calls [onLoginSuccess] once tokens are stored; the shell then fetches the user. */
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
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Xl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Lg, Alignment.CenterVertically)
    ) {
        LoginMark()
        Text(
            text = stringResource(R.string.main_login_welcome),
            style = MaterialTheme.typography.displaySmall,
            color = ElekColors.Ink
        )
        PastelTextField(
            value = state.email,
            onValueChange = vm::onEmailChange,
            placeholder = stringResource(R.string.main_login_email_placeholder),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = { vm.submitEmail() }),
            modifier = Modifier.fillMaxWidth()
        )
        state.errorMessage?.let {
            Text(
                text = it.asString(),
                style = MaterialTheme.typography.bodySmall,
                color = ElekColors.Error,
                modifier = Modifier.fillMaxWidth()
            )
        }
        RaisedButton(
            title = stringResource(R.string.main_login_register_button),
            backgroundColor = ElekColors.Pink,
            onClick = vm::submitEmail,
            enabled = !state.isLoading,
            modifier = Modifier.fillMaxWidth()
        )
        GoogleButton(
            enabled = !state.isLoading,
            onClick = {
                vm.signInWithGoogle { clientId -> requestGoogleIdToken(context, clientId) }
            }
        )
        if (state.isLoading) CircularProgressIndicator(color = ElekColors.PinkDeep, strokeWidth = 2.dp, modifier = Modifier.size(24.dp))
    }

    if (state.showPasswordSheet) {
        PasswordSheet(
            state = state,
            onPasswordChange = vm::onPasswordChange,
            onSubmit = vm::submitPassword,
            onDismiss = vm::dismissPasswordSheet
        )
    }
}

/** The app mark on the pink / blue pastel composition of the login screen. */
@Composable
private fun LoginMark() {
    Box(modifier = Modifier.size(200.dp), contentAlignment = Alignment.Center) {
        Box(
            modifier = Modifier
                .size(148.dp)
                .align(Alignment.TopStart)
                .clip(CircleShape)
                .background(ElekColors.PinkMist)
        )
        Box(
            modifier = Modifier
                .size(132.dp)
                .align(Alignment.BottomEnd)
                .clip(CircleShape)
                .background(ElekColors.BlueMist)
        )
        Image(
            painter = painterResource(R.drawable.img_elek),
            contentDescription = null,
            modifier = Modifier.size(140.dp)
        )
    }
}

/** Surface fill with a hairline border, so it stays quiet next to the pink primary button. */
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
            fontWeight = FontWeight.Bold,
            style = MaterialTheme.typography.titleMedium
        )
        Text(
            text = stringResource(R.string.main_login_google_button),
            color = labelColor,
            style = MaterialTheme.typography.titleMedium
        )
    }
}

/** Muted pastel input: rounded button shape, a pink border while focused and ink text. */
@Composable
private fun PastelTextField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    keyboardActions: KeyboardActions = KeyboardActions.Default,
    visualTransformation: VisualTransformation = VisualTransformation.None
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        placeholder = {
            Text(
                text = placeholder,
                style = MaterialTheme.typography.bodyLarge,
                color = ElekColors.InkFaint
            )
        },
        singleLine = true,
        shape = RoundedCornerShape(ElekRadius.Button),
        textStyle = MaterialTheme.typography.bodyLarge,
        visualTransformation = visualTransformation,
        keyboardOptions = keyboardOptions,
        keyboardActions = keyboardActions,
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = ElekColors.Ink,
            unfocusedTextColor = ElekColors.Ink,
            cursorColor = ElekColors.PinkDeep,
            focusedContainerColor = ElekColors.SurfaceMuted,
            unfocusedContainerColor = ElekColors.SurfaceMuted,
            focusedBorderColor = ElekColors.PinkDeep,
            unfocusedBorderColor = ElekColors.Hairline
        ),
        modifier = modifier
    )
}

/** The iOS password sheet as a Material bottom sheet on a plain pastel surface. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PasswordSheet(
    state: LoginUiState,
    onPasswordChange: (String) -> Unit,
    onSubmit: () -> Unit,
    onDismiss: () -> Unit
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = ElekColors.Surface,
        shape = RoundedCornerShape(topStart = ElekRadius.Sheet, topEnd = ElekRadius.Sheet)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .imePadding()
                .navigationBarsPadding()
                .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Sm),
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Lg)
        ) {
            Text(
                text = stringResource(R.string.main_login_password_title),
                style = MaterialTheme.typography.headlineSmall,
                color = ElekColors.Ink
            )
            PastelTextField(
                value = state.password,
                onValueChange = onPasswordChange,
                placeholder = stringResource(R.string.main_login_password_hint),
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { onSubmit() }),
                modifier = Modifier.fillMaxWidth()
            )
            state.passwordError?.let {
                Text(text = it.asString(), style = MaterialTheme.typography.bodySmall, color = ElekColors.Error)
            }
            RaisedButton(
                title = stringResource(R.string.main_login_password_submit),
                backgroundColor = ElekColors.Pink,
                onClick = onSubmit,
                enabled = !state.isPasswordLoading,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}
