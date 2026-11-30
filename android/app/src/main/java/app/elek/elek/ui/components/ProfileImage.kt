package app.elek.elek.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import app.elek.elek.common.thumbnailUrl
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekGradients
import coil.compose.SubcomposeAsyncImage

/**
 * Round profile picture with a pastel placeholder, optionally inside the brand gradient ring
 * (iOS `ProfileImageView`).
 */
@Composable
fun ProfileImage(
    imageUrl: String?,
    size: Dp,
    modifier: Modifier = Modifier,
    useThumbnail: Boolean = false,
    ring: Boolean = false
) {
    val url = if (useThumbnail) thumbnailUrl(imageUrl) else imageUrl
    val picture = @Composable {
        if (url.isNullOrEmpty()) {
            Placeholder(size, Modifier)
        } else {
            SubcomposeAsyncImage(
                model = url,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.size(size).clip(CircleShape),
                loading = { Placeholder(size, Modifier) },
                error = { Placeholder(size, Modifier) }
            )
        }
    }
    if (ring) {
        Box(
            modifier = modifier
                .size(size + 6.dp)
                .clip(CircleShape)
                .background(ElekGradients.Brand),
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .size(size + 2.dp)
                    .clip(CircleShape)
                    .background(ElekColors.Surface),
                contentAlignment = Alignment.Center
            ) {
                picture()
            }
        }
    } else {
        Box(modifier = modifier) { picture() }
    }
}

@Composable
private fun Placeholder(size: Dp, modifier: Modifier) {
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(ElekColors.PinkMist)
            .border(1.dp, ElekColors.Hairline, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = Icons.Filled.AccountCircle,
            contentDescription = null,
            tint = ElekColors.PinkDeep.copy(alpha = 0.7f),
            modifier = Modifier.size(size * 0.8f)
        )
    }
}
