import Foundation

struct BlockedUser: Codable, Identifiable {
    let id: String
    let name: String
    let profileImage: String?
    let age: Int?
}
