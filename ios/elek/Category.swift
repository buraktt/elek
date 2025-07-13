import Foundation

struct Category: Codable, Identifiable, Hashable {
    let id: String
    let name: String
    let isActive: Bool?
}

struct UserCategory: Codable {
    let id: String
    let isActive: Bool
}
