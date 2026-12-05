package app.elek.elek.question

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.common.LocalAppContainer
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.PastelPill
import app.elek.elek.ui.components.RaisedBox
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekSpacing

/** Pink pill with the category label (iOS `CategoryTag`). */
@Composable
fun CategoryTag(categoryId: String, modifier: Modifier = Modifier) {
    val store = LocalAppContainer.current.categoryStore
    val categories by store.categories.collectAsStateWithLifecycle()
    LaunchedEffect(categories.isEmpty()) {
        if (categories.isEmpty()) store.load()
    }
    PastelPill(
        text = categories.firstOrNull { it.id == categoryId }?.label ?: categoryId,
        modifier = modifier,
        tone = ElekColors.PinkSoft
    )
}

/** The question in a pink mist raised box (iOS `QuestionText`). */
@Composable
fun QuestionText(text: String, modifier: Modifier = Modifier) {
    RaisedBox(boxColor = ElekColors.PinkMist, modifier = modifier) {
        Text(
            text = text,
            style = MaterialTheme.typography.headlineMedium,
            color = ElekColors.Ink,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().padding(ElekSpacing.Xl)
        )
    }
}

/** Question text with an optional chosen answer below it (iOS `QuestionPreview`). */
@Composable
fun QuestionPreview(questionText: String, modifier: Modifier = Modifier, choiceText: String? = null) {
    PastelCard(modifier = modifier.fillMaxWidth(), tone = ElekColors.BlueMist) {
        Text(
            text = questionText,
            style = MaterialTheme.typography.titleMedium,
            color = ElekColors.Ink
        )
        if (!choiceText.isNullOrEmpty()) {
            Text(
                text = choiceText,
                style = MaterialTheme.typography.bodyMedium,
                color = ElekColors.InkSoft
            )
        }
    }
}
