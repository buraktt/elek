import Foundation

struct Badge: Decodable, Identifiable, Hashable {
    let id = UUID()
    let badge: String
    let expiresAt: String?

    private enum CodingKeys: String, CodingKey {
        case badge, expiresAt
    }

    var info: BadgeInfo {
        return BadgeInfo.allBadges.first { $0.badge == self.badge } ?? BadgeInfo.defaultBadge
    }
}
