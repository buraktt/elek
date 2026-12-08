import Foundation

struct User: Codable, Equatable {
    let id: String
    let name: String
    let birthday: String?
    var categories: [String]?
    // Onboarding/user flow state coming from server (e.g. "profile", "register", "categories", "communicationPreferences")
    var state: String?
    let profileImageUrl: String?
    var profileImage: String?
    var isProfileImageSafe: Bool?
    // Communication settings from the server
    var chatThreshold: Int?
    var notifyOnPublish: Bool?
    var notifyOnFollow: Bool?
    var notifyOnReply: Bool?
}
