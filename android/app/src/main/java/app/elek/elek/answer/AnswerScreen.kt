package app.elek.elek.answer

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun AnswerScreen(
    question: Question,
    onChoiceSelected: (String) -> Unit,
    onSubmit: () -> Unit,
    onSkip: () -> Unit
) {
    var selectedChoice by remember { mutableStateOf<String?>(null) }

    Column(modifier = Modifier.padding(16.dp)) {
        Text(text = question.category, style = MaterialTheme.typography.headlineSmall)
        Spacer(modifier = Modifier.height(8.dp))
        Text(text = question.label, style = MaterialTheme.typography.bodyLarge)
        Spacer(modifier = Modifier.height(16.dp))
        question.choices.forEach { choice ->
            Row(
                Modifier
                    .fillMaxWidth()
                    .selectable(
                        selected = (choice == selectedChoice),
                        onClick = {
                            selectedChoice = choice
                            onChoiceSelected(choice)
                        }
                    )
                    .padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                RadioButton(
                    selected = (choice == selectedChoice),
                    onClick = {
                        selectedChoice = choice
                        onChoiceSelected(choice)
                    }
                )
                Text(
                    text = choice,
                    style = MaterialTheme.typography.bodyLarge,
                    modifier = Modifier.padding(start = 16.dp)
                )
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
        Row {
            Button(onClick = onSkip) {
                Text("Skip")
            }
            Spacer(modifier = Modifier.weight(1f))
            Button(
                onClick = onSubmit,
                enabled = selectedChoice != null
            ) {
                Text("Submit")
            }
        }
    }
}
