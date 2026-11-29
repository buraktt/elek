package app.elek.elek.question

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.ui.components.RaisedBox
import app.elek.elek.ui.theme.HelvetiHand

/** Pink pill with the category label (iOS `CategoryTag`). */
@Composable
fun CategoryTag(categoryId: String, modifier: Modifier = Modifier) {
    val store = LocalAppContainer.current.categoryStore
    val categories by store.categories.collectAsStateWithLifecycle()
    LaunchedEffect(categories.isEmpty()) {
        if (categories.isEmpty()) store.load()
    }
    Box(modifier = modifier.clip(RoundedCornerShape(12.dp)).background(Color(0xFFF65DBC))) {
        Text(
            text = categories.firstOrNull { it.id == categoryId }?.label ?: categoryId,
            color = Color.White,
            fontFamily = HelvetiHand,
            fontSize = 13.sp,
            modifier = Modifier.padding(8.dp)
        )
    }
}

/** The question in a dark raised box (iOS `QuestionText`). */
@Composable
fun QuestionText(text: String, modifier: Modifier = Modifier) {
    RaisedBox(boxColor = Color(0xFF293E5F), modifier = modifier) {
        Text(
            text = text,
            color = Color(0xFFDFE2E7),
            fontFamily = HelvetiHand,
            fontSize = 22.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().padding(16.dp)
        )
    }
}

/** Question text with an optional chosen answer below it (iOS `QuestionPreview`). */
@Composable
fun QuestionPreview(questionText: String, modifier: Modifier = Modifier, choiceText: String? = null) {
    Box(modifier = modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant).padding(8.dp)) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(MaterialTheme.colorScheme.background)
                .padding(8.dp)
        ) {
            Text(text = questionText, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
            if (!choiceText.isNullOrEmpty()) {
                Text(
                    text = choiceText,
                    fontSize = 15.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f),
                    modifier = Modifier.padding(top = 6.dp)
                )
            }
        }
    }
}
