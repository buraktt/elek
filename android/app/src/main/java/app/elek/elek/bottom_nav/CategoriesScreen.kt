package app.elek.elek.bottom_nav

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.elek.elek.user.dto.Category

@Composable
fun CategoriesScreen(viewModel: CategoriesViewModel) {
    val allCategories by viewModel.allCategories.collectAsState()

    Column(modifier = Modifier.fillMaxSize()) {
        LazyColumn(modifier = Modifier.weight(1f)) {
            items(allCategories) { category ->
                CategoryRow(
                    category = category,
                    onCategorySelected = viewModel::onCategorySelected
                )
            }
        }
        Button(
            onClick = viewModel::onSaveClick,
            modifier = Modifier
                .align(Alignment.CenterHorizontally)
                .padding(16.dp)
        ) {
            Text(text = "Save")
        }
    }
}

@Composable
fun CategoryRow(category: Category, onCategorySelected: (Category, Boolean) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Checkbox(
            checked = category.isActive ?: false,
            onCheckedChange = { onCategorySelected(category, it) }
        )
        Text(text = category.name)
    }
}
