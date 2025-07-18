import Foundation

struct Comment: Codable, Identifiable {
    let id: String
    let type: String
    let parent: String
    let text: String
    let createdBy: String
    let likes: Int
    let dislikes: Int
    let createdAt: String
    let comments: Int
}
