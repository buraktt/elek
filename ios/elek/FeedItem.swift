import Foundation

struct FeedItem: Codable, Identifiable {
    let id: String
    let type: String
    let users: [User]
    let createdAt: String
    let question: String?
    let choice: String?
    let comment: String?
    let data: FeedItemData?
    let meta: FeedItemMeta?

    struct User: Codable, Identifiable {
        let id: String
        let name: String
        let profileImage: String?
        let age: Int
    }

    struct FeedItemData: Codable {
        let question: String?
        let choice: String?
        let comment: String?
    }

    struct FeedItemMeta: Codable {
        let badge: String?
        let followerId: String?
    }
}
