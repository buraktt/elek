package app.elek.elek.profile

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import app.elek.elek.R
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.components.ElekTopBar

/** iOS only shows the screen title here; the app signs in with Google, so there is no password form. */
@Composable
fun ChangePasswordScreen(nav: AppNavigator) {
    Scaffold(topBar = { ElekTopBar(title = stringResource(R.string.profile_account_change_password), onBack = nav::back) }) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize(), contentAlignment = Alignment.Center) {
            Text(stringResource(R.string.profile_change_password_title))
        }
    }
}
