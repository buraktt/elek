package app.elek.elek.answer

import kotlinx.serialization.Serializable



// {
//   "id": "001u7COu01bFo44WbmuB",
//   "label": "Bir kadında ilk nereye bakarsın?",
//   "choices": [
//     {
//       "id": "001u7COu3R47rN4WgjsG",
//       "label": "gözlere"
//     },
//     {
//       "id": "001u7COu0FGj4Y2RbeZb",
//       "label": "göğüslere"
//     },
//     {
//       "id": "001u7COu1RdqYA4e4nA7",
//       "label": "yüze"
//     },
//     {
//       "id": "001u7COu1P0FPo2eaTXv",
//       "label": "vücuda"
//     }
//   ],
//   "category": "relationships"
// }


@Serializable
data class Question(
    val id: String,
    val label: String,
    val category: String,
    val choices: List<Choice>,
    val createdAt: String? = null,
    val votes: Int? = 0,
    val likes: Int? = 0,
    val dislikes: Int? = 0,
    val skips: Int? = 0,
    val createdBy: String? = null,
    val choice: String? = null,
    val reaction: String? = null
)

@Serializable
data class Choice(
    val id: String,
    val label: String,
    val votes: Int? = 0
)
