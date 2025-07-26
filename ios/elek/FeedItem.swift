import Foundation

struct FeedItem: Codable, Identifiable {
    let id: String
    let type: String
    let createdAt: String
}
