import Foundation

struct BlockedUser: Codable, Identifiable {
    let id: String
    let blockedUserId: String
    let name: String
    let profileImage: String?
    let age: Int?
}
