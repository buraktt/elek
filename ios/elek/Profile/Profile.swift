import Foundation

struct Profile: Codable {
    let id: String
    let name: String
    let age: Int
    let profileImage: String?
    let comments: Int
    let likes: Int
    let dislikes: Int
    let votes: Int
    let badges: Int
    var isFollowing: Bool
    var similarity: Double?
    var chatId: String?
}

struct Similarity: Codable {
    let similarity: Double
}
