import Foundation

struct BlockedUser: Codable, Identifiable {
    let id: String
    let name: String
    var isBlocked: Bool = true
}
