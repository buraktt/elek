import Foundation

struct BadgeInfo: Identifiable {
    let id = UUID()
    let badge: String
    let image: String
    let type: String
    let description: String
    let howToGet: String

    static let allBadges: [BadgeInfo] = [
        BadgeInfo(badge: "kurtlu", image: "worm", type: "temporary", description: "A sample description", howToGet: "You can get kurtlu by doing XYZ"),
        BadgeInfo(badge: "origamici", image: "origami", type: "permanent", description: "A sample description", howToGet: "You can get origamici by doing XYZ"),
    ]

    static let defaultBadge = BadgeInfo(badge: "unknown", image: "error", type: "unknown", description: "This badge does not exist.", howToGet: "N/A")
}
