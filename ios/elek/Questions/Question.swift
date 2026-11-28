import Foundation

struct Question: Codable, Identifiable, Equatable {
    let id: String
    let text: String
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
    let createdBy: String?
    let createdByName: String?
    let createdByProfileImage: String?
}

struct Choice: Codable, Identifiable, Equatable {
    let id: String
    let text: String
    let votes: Int?
}
