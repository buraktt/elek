package app.elek.elek.answer

data class Question(
    val id: String,
    val label: String,
    val category: String,
    val choices: List<String>
)
