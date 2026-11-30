package app.elek.elek.splash

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.elek.elek.R
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing
import app.elek.elek.ui.theme.elekCanvas

/** Logo and name while the app decides where to route (iOS `SplashScreen`). */
@Composable
fun SplashScreen() {
    Column(
        modifier = Modifier.fillMaxSize().elekCanvas(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xl, Alignment.CenterVertically)
    ) {
        // Flat splash: the mark alone on the canvas, then the oversized name.
        Image(
            painter = painterResource(R.drawable.img_elek),
            contentDescription = null,
            colorFilter = ColorFilter.tint(ElekColors.Ink),
            modifier = Modifier.size(120.dp)
        )
        Text(
            text = stringResource(R.string.main_splash_title),
            style = MaterialTheme.typography.displayLarge,
            color = ElekColors.Ink
        )
    }
}
