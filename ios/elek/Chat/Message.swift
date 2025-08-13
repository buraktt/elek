import Foundation

struct RepliedMessage: Codable, Identifiable, Equatable, Hashable {
    let id: String
    let chatId: String
    let senderId: String
    let content: String
    let createdAt: String
}

struct Message: Codable, Identifiable, Equatable, Hashable {
    let id: String
    let chatId: String
    let senderId: String
    let content: String
    let createdAt: String
    let replyTo: String?
    var replyToMessage: RepliedMessage?

    // Make messages equatable by ID
    static func == (lhs: Message, rhs: Message) -> Bool {
        return lhs.id == rhs.id
    }

    // Implement hash(into:) for Hashable conformance
    func hash(into hasher: inout Hasher) {
        // Only hash by ID since that's what we use for equality
        hasher.combine(id)
    }

    // Helper method for date comparison
    func getCreationDate() -> Date {
        return createdAt.iso8601withFractionalSeconds ?? Date.distantPast
    }
}
