import Foundation

struct Question: Codable, Identifiable {
    let id: String
    let label: String
    let category: String
    let choices: [Choice]
    let votes: Int?
    let skips: Int?
    let likes: Int?
    let dislikes: Int?
    let choice: String?
}

struct Choice: Codable, Identifiable {
    let id: String
    let label: String
    let votes: Int?
}
