package app.elek.elek.splash

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.elek.elek.R
import app.elek.elek.ui.components.ErrorView

/** Shown when the API cannot be reached; [onRetry] repeats the startup request (iOS `ApiDownScreen`). */
@Composable
fun ApiDownScreen(onRetry: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        ErrorView(message = stringResource(R.string.main_api_down_message))
        Button(
            onClick = onRetry,
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier.fillMaxWidth().height(52.dp).padding(horizontal = 16.dp)
        ) {
            Text(stringResource(R.string.main_api_down_retry), style = MaterialTheme.typography.titleMedium)
        }
    }
}
