import Foundation

struct Chat: Codable, Identifiable {
    let id: String
    let participants: [Participant]
    let createdAt: String
    let updatedAt: String
    let lastMessageId: String?
    let lastMessageContent: String?
}

struct Participant: Codable, Identifiable {
    var id: String { userId }
    let userId: String
    let name: String
    let lastViewedAt: String?
}
