package app.elek.elek.ui.components

import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.Dp
import app.elek.elek.common.thumbnailUrl
import app.elek.elek.ui.theme.ElekColors
import coil.compose.SubcomposeAsyncImage

/** Round profile picture with a teal person placeholder (iOS `ProfileImageView`). */
@Composable
fun ProfileImage(
    imageUrl: String?,
    size: Dp,
    modifier: Modifier = Modifier,
    useThumbnail: Boolean = false
) {
    val url = if (useThumbnail) thumbnailUrl(imageUrl) else imageUrl
    if (url.isNullOrEmpty()) {
        Placeholder(size, modifier)
    } else {
        SubcomposeAsyncImage(
            model = url,
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = modifier.size(size).clip(CircleShape),
            loading = { Placeholder(size, Modifier) },
            error = { Placeholder(size, Modifier) }
        )
    }
}

@Composable
private fun Placeholder(size: Dp, modifier: Modifier) {
    Icon(
        imageVector = Icons.Filled.AccountCircle,
        contentDescription = null,
        tint = ElekColors.Teal,
        modifier = modifier.size(size)
    )
}
