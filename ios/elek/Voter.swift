import Foundation

struct Voter: Codable, Identifiable {
    let id: String
    let userId: String
    let createdAt: String
    let name: String
    let profileImage: String
    let age: Int
}
