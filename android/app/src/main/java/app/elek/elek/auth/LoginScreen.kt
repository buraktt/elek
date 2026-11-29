package app.elek.elek.auth

import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.BuildConfig
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.ui.theme.ElekColors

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
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(20.dp, Alignment.CenterVertically)
    ) {
        Image(painter = painterResource(R.drawable.img_elek), contentDescription = null, modifier = Modifier.size(160.dp))
        Text(
            text = stringResource(R.string.main_login_welcome),
            style = MaterialTheme.typography.displaySmall,
            fontWeight = FontWeight.Bold
        )
        OutlinedTextField(
            value = state.email,
            onValueChange = vm::onEmailChange,
            placeholder = { Text(stringResource(R.string.main_login_email_placeholder)) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = { vm.submitEmail() }),
            modifier = Modifier.fillMaxWidth()
        )
        state.errorMessage?.let {
            Text(text = it.asString(), color = MaterialTheme.colorScheme.error, modifier = Modifier.fillMaxWidth())
        }
        Button(
            onClick = vm::submitEmail,
            enabled = !state.isLoading,
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier.fillMaxWidth().height(52.dp)
        ) {
            Text(stringResource(R.string.main_login_register_button), style = MaterialTheme.typography.titleMedium)
        }
        GoogleButton(
            enabled = !state.isLoading,
            onClick = {
                vm.signInWithGoogle { clientId -> requestGoogleIdToken(context, clientId) }
            }
        )
        if (state.isLoading) CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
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

@Composable
private fun GoogleButton(enabled: Boolean, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        enabled = enabled,
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(containerColor = Color.White),
        modifier = Modifier
            .fillMaxWidth()
            .height(52.dp)
            .border(1.dp, ElekColors.Gray, RoundedCornerShape(10.dp))
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("G", color = ElekColors.Red, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
            Text(
                text = stringResource(R.string.main_login_google_button),
                color = Color.Black,
                style = MaterialTheme.typography.titleMedium
            )
        }
    }
}

/** The iOS password sheet as a Material bottom sheet. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PasswordSheet(
    state: LoginUiState,
    onPasswordChange: (String) -> Unit,
    onSubmit: () -> Unit,
    onDismiss: () -> Unit
) {
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .imePadding()
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(stringResource(R.string.main_login_password_title), style = MaterialTheme.typography.titleMedium)
            OutlinedTextField(
                value = state.password,
                onValueChange = onPasswordChange,
                placeholder = { Text(stringResource(R.string.main_login_password_hint)) },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { onSubmit() }),
                modifier = Modifier.fillMaxWidth()
            )
            state.passwordError?.let { Text(text = it.asString(), color = MaterialTheme.colorScheme.error) }
            Button(
                onClick = onSubmit,
                enabled = !state.isPasswordLoading,
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) {
                Text(stringResource(R.string.main_login_password_submit), style = MaterialTheme.typography.titleMedium)
            }
        }
    }
}
