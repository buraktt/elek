import Foundation

struct Vote: Codable, Identifiable {
    let id: String
    let category: String
    let questionId: String
    let choiceId: String
    let createdAt: String
    let question: String
    let choice: String
}
