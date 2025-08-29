import Foundation

struct Category: Codable, Identifiable, Hashable {
    let id: String
    let label: String
    let isActive: Bool?
}

