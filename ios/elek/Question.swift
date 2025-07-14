import Foundation

struct Question: Codable, Identifiable {
    let id: String
    let label: String
    let category: String
    let categoryId: String
    let choices: [Choice]
}

struct Choice: Codable, Identifiable {
    let id: String
    let label: String
}
