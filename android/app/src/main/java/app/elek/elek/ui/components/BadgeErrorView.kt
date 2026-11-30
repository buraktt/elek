package app.elek.elek.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.elek.elek.R
import app.elek.elek.data.BadgeInfo
import app.elek.elek.navigation.AppNavigator
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import app.elek.elek.ui.theme.HelvetiHand

/**
 * The badges a user needs (or must not own) to answer a question (iOS `BadgeErrorView`).
 * Tapping a badge opens its detail screen; [onNavigate] runs first so a hosting sheet can close itself.
 */
@Composable
fun BadgeErrorView(
    mustHave: List<String>?,
    mustNotHave: List<String>?,
    nav: AppNavigator,
    modifier: Modifier = Modifier,
    onNavigate: () -> Unit = {}
) {
    val shape = RoundedCornerShape(ElekRadius.Card)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(bottom = 4.dp)
            .shadow(6.dp, shape)
            .clip(shape)
            .background(ElekColors.PinkMist)
            .border(1.dp, ElekColors.Hairline, shape)
            .padding(ElekSpacing.Lg),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            text = stringResource(R.string.questions_badges_not_met),
            fontFamily = HelvetiHand,
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold,
            color = ElekColors.Ink,
            modifier = Modifier.padding(bottom = ElekSpacing.Xl)
        )
        BadgeSection(stringResource(R.string.questions_must_have), mustHave, nav, onNavigate)
        BadgeSection(stringResource(R.string.questions_must_not_have), mustNotHave, nav, onNavigate)
    }
}

@Composable
private fun BadgeSection(title: String, badges: List<String>?, nav: AppNavigator, onNavigate: () -> Unit) {
    if (badges.isNullOrEmpty()) return
    Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            text = title,
            fontFamily = HelvetiHand,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold,
            color = ElekColors.InkSoft
        )
        badges.forEach { badge ->
            BadgeRow(badge) {
                onNavigate()
                nav.toBadgeDetail(badge)
            }
        }
    }
}

@Composable
private fun BadgeRow(badge: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(ElekRadius.Pill))
            .background(ElekColors.Surface)
            .border(1.dp, ElekColors.Hairline, RoundedCornerShape(ElekRadius.Pill))
            .clickable(onClick = onClick)
            .padding(ElekSpacing.Md),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)
    ) {
        Image(painter = painterResource(BadgeInfo.forBadge(badge).image), contentDescription = null, modifier = Modifier.size(40.dp))
        Text(text = badge, fontSize = 16.sp, color = ElekColors.Ink)
    }
}
