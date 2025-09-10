import Foundation

struct Comment: Codable, Identifiable, Equatable {
    let id: String
    let type: String
    let parent: String
    let text: String
    let createdBy: String
    var likes: Int
    var dislikes: Int
    let createdAt: String
    let comments: Int
    let name: String
    let profileImage: String?
    let choice: String?

    // Helper method for date comparison
    func getCreationDate() -> Date {
        return createdAt.iso8601withFractionalSeconds ?? Date.distantPast
    }
}
