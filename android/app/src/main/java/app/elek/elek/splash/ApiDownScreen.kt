package app.elek.elek.splash

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.elek.elek.R
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing
import app.elek.elek.ui.theme.elekCanvas

/** Shown when the API cannot be reached; [onRetry] repeats the startup request (iOS `ApiDownScreen`). */
@Composable
fun ApiDownScreen(onRetry: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .elekCanvas()
            .padding(horizontal = ElekSpacing.Xl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Lg, Alignment.CenterVertically)
    ) {
        Text(
            text = stringResource(R.string.main_splash_title),
            style = MaterialTheme.typography.displaySmall,
            color = ElekColors.Ink
        )
        Box(
            modifier = Modifier
                .size(160.dp)
                .clip(CircleShape)
                .background(ElekColors.BlueMist),
            contentAlignment = Alignment.Center
        ) {
            Image(
                painter = painterResource(R.drawable.img_error),
                contentDescription = null,
                colorFilter = ColorFilter.tint(ElekColors.InkSoft),
                modifier = Modifier.size(104.dp)
            )
        }
        Text(
            text = stringResource(R.string.main_api_down_message),
            style = MaterialTheme.typography.bodyMedium,
            color = ElekColors.InkSoft,
            textAlign = TextAlign.Center
        )
        RaisedButton(
            title = stringResource(R.string.main_api_down_retry),
            backgroundColor = ElekColors.Pink,
            onClick = onRetry,
            modifier = Modifier.fillMaxWidth()
        )
    }
}
