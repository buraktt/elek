package app.elek.elek.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.elek.elek.R
import app.elek.elek.common.appViewModel
import app.elek.elek.ui.components.ElekScreenHeader
import app.elek.elek.ui.components.PastelCard
import app.elek.elek.ui.components.RaisedButton
import app.elek.elek.ui.theme.ElekColors
import app.elek.elek.ui.theme.ElekRadius
import app.elek.elek.ui.theme.ElekSpacing
import java.text.DateFormat
import java.util.Date

/** Name and birthday form; routing continues through `user.state` once the user store is updated. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RegistrationDetailScreen() {
    val vm = appViewModel { c -> RegistrationDetailViewModel(c.api, c.userStore) }
    val state by vm.state.collectAsStateWithLifecycle()
    var showPicker by remember { mutableStateOf(false) }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            ElekScreenHeader(
                title = stringResource(R.string.registration_detail_complete_registration),
                modifier = Modifier.statusBarsPadding(),
                accent = ElekColors.Blue
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = ElekSpacing.Lg, vertical = ElekSpacing.Md),
            verticalArrangement = Arrangement.spacedBy(ElekSpacing.Lg)
        ) {
            PastelCard(modifier = Modifier.fillMaxWidth(), tone = ElekColors.Surface) {
                Column(verticalArrangement = Arrangement.spacedBy(ElekSpacing.Xl)) {
                    Column(verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)) {
                        FieldLabel(stringResource(R.string.registration_detail_name_label))
                        OutlinedTextField(
                            value = state.name,
                            onValueChange = vm::onNameChange,
                            singleLine = true,
                            textStyle = MaterialTheme.typography.bodyLarge,
                            shape = RoundedCornerShape(ElekRadius.Button),
                            keyboardOptions = KeyboardOptions(
                                capitalization = KeyboardCapitalization.None,
                                autoCorrect = false
                            ),
                            keyboardActions = KeyboardActions.Default,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = ElekColors.Ink,
                                unfocusedTextColor = ElekColors.Ink,
                                cursorColor = ElekColors.BlueDeep,
                                focusedContainerColor = ElekColors.SurfaceMuted,
                                unfocusedContainerColor = ElekColors.SurfaceMuted,
                                focusedBorderColor = ElekColors.BlueDeep,
                                unfocusedBorderColor = ElekColors.Hairline
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(ElekSpacing.Sm)) {
                        FieldLabel(stringResource(R.string.registration_detail_birthday_label))
                        BirthdayButton(
                            text = DateFormat.getDateInstance(DateFormat.LONG).format(Date(state.birthdayMillis))
                        ) { showPicker = true }
                    }
                }
            }
            state.errorMessage?.let {
                Text(text = it.asString(), style = MaterialTheme.typography.bodySmall, color = ElekColors.Error)
            }
            RaisedButton(
                title = stringResource(if (state.isLoading) R.string.common_submitting else R.string.common_submit),
                backgroundColor = ElekColors.Pink,
                onClick = vm::submit,
                enabled = state.isFormValid && !state.isLoading,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }

    if (showPicker) {
        val pickerState = rememberDatePickerState(initialSelectedDateMillis = utcMidnightOf(state.birthdayMillis))
        DatePickerDialog(
            onDismissRequest = { showPicker = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        pickerState.selectedDateMillis?.let(vm::onBirthdayPicked)
                        showPicker = false
                    }
                ) { Text(text = stringResource(R.string.common_submit), color = ElekColors.BlueDeep) }
            },
            dismissButton = {
                TextButton(onClick = { showPicker = false }) {
                    Text(text = stringResource(R.string.common_cancel), color = ElekColors.InkSoft)
                }
            }
        ) {
            DatePicker(state = pickerState)
        }
    }
}

/** Muted ink label above a form control. */
@Composable
private fun FieldLabel(text: String) {
    Text(text = text, style = MaterialTheme.typography.labelMedium, color = ElekColors.InkSoft)
}

/** The birthday as a muted pastel field look-alike that opens the date picker. */
@Composable
private fun BirthdayButton(text: String, onClick: () -> Unit) {
    val shape = RoundedCornerShape(ElekRadius.Button)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(52.dp)
            .clip(shape)
            .background(ElekColors.SurfaceMuted)
            .border(1.dp, ElekColors.Hairline, shape)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = ElekSpacing.Lg),
        horizontalArrangement = Arrangement.spacedBy(ElekSpacing.Sm),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = Icons.Filled.DateRange,
            contentDescription = null,
            tint = ElekColors.BlueDeep,
            modifier = Modifier.size(20.dp)
        )
        Text(
            text = text,
            style = MaterialTheme.typography.bodyLarge,
            color = ElekColors.Ink
        )
    }
}
