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

    /// Helper method for date comparison
    func getCreationDate() -> Date {
        return createdAt.iso8601withFractionalSeconds ?? Date.distantPast
    }
}

/// Conform to BubbleListItem so BubbleListView can be generic
extension Comment: BubbleListItem {
    var authorId: String {
        createdBy
    }

    var profileImageUrl: String? {
        profileImage
    }

    var displayName: String? {
        name
    }

    var textContent: String {
        text
    }

    var choiceId: String? {
        choice
    }
}
