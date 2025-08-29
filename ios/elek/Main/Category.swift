import Foundation

struct Category: Codable, Identifiable, Hashable {
    let id: String
    let text: String
    let isActive: Bool?
}

