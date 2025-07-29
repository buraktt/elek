import Foundation

struct FollowedUser: Codable, Identifiable {
    let id: String
    let name: String
    let profileImage: String?
    let age: Int
}
