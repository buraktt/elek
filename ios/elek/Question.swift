import Foundation

struct Question: Codable, Identifiable {
    let id: String
    let label: String
    let category: CategoryInfo
    let choices: [Choice]
}

struct CategoryInfo: Codable {
    let id: String
    let label: String
}

struct Choice: Codable, Identifiable {
    let id: String
    let label: String
}
