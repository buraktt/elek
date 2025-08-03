import Foundation

struct Question: Codable, Identifiable {
    let id: String
    let label: String
    let category: String
    let choices: [Choice]
    let votes: Int?
    let skips: Int?
    var likes: Int?
    var dislikes: Int?
    let choice: String?
    var reaction: String?
    let comments: Int?
    var isFollowing: Bool?
}

struct Choice: Codable, Identifiable {
    let id: String
    let label: String
    let votes: Int?
}
