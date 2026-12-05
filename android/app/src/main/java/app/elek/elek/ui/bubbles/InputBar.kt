package app.elek.elek.ui.bubbles

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import app.elek.elek.R
import app.elek.elek.ui.components.PastelDivider
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing

/** Text field with a send button used for comments and chat messages (iOS `InputBarView`). */
@Composable
fun InputBar(
    placeholder: String,
    text: String,
    onTextChange: (String) -> Unit,
    onSend: () -> Unit,
    modifier: Modifier = Modifier,
    maxLength: Int = 500,
    maxLines: Int = 5
) {
    val canSend = text.isNotBlank()
    val shape = RoundedCornerShape(ElekRadius.Pill)
    Column(modifier = modifier.fillMaxWidth().background(ElekColors.Surface)) {
        PastelDivider()
        Row(
            modifier = Modifier.padding(horizontal = ElekSpacing.Md, vertical = ElekSpacing.Sm),
            horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Md),
            verticalAlignment = Alignment.Bottom
        ) {
            BasicTextField(
                value = text,
                onValueChange = { onTextChange(it.take(maxLength)) },
                maxLines = maxLines,
                textStyle = MaterialTheme.typography.bodyLarge.copy(color = ElekColors.Ink),
                cursorBrush = SolidColor(ElekColors.PinkDeep),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                modifier = Modifier.weight(1f),
                decorationBox = { inner ->
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 40.dp)
                            .background(ElekColors.SurfaceMuted, shape)
                            .border(1.dp, ElekColors.Hairline, shape)
                            .padding(horizontal = ElekSpacing.Md, vertical = ElekSpacing.Sm),
                        contentAlignment = Alignment.CenterStart
                    ) {
                        if (text.isEmpty()) {
                            Text(
                                text = placeholder,
                                style = MaterialTheme.typography.bodyMedium,
                                color = ElekColors.InkFaint
                            )
                        }
                        inner()
                    }
                }
            )
            IconButton(
                onClick = onSend,
                enabled = canSend,
                modifier = Modifier.size(40.dp),
                colors = IconButtonDefaults.iconButtonColors(
                    containerColor = ElekColors.Pink,
                    contentColor = ElekColors.Ink,
                    disabledContainerColor = ElekColors.SurfaceMuted,
                    disabledContentColor = ElekColors.InkFaint
                )
            ) {
                Icon(
                    imageVector = Icons.Filled.Send,
                    contentDescription = stringResource(R.string.chat_send_description),
                    modifier = Modifier.size(18.dp)
                )
            }
        }
    }
}
