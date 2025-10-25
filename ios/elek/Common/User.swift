import Foundation


import Foundation

struct User: Codable, Equatable {
    let id: String
    let name: String
    let birthday: String?
    let registrationCompleted: Bool
    let setupCompleted: Bool
    var categories: [String]?
    // Onboarding/user flow state coming from server (e.g. "register", "categories", "communicationPreferences")
    var state: String?
    let profileImageUrl: String?
    var profileImage: String?
    var isProfileImageSafe: Bool?
    // Communication settings from the server
    var chatThreshold: Int?
    var notifyOnPublish: Bool?
    var notifyOnFollow: Bool?
    var notifyOnReply: Bool?

    static func == (lhs: User, rhs: User) -> Bool {
        lhs.id == rhs.id &&
        lhs.name == rhs.name &&
        lhs.birthday == rhs.birthday &&
        lhs.registrationCompleted == rhs.registrationCompleted &&
        lhs.setupCompleted == rhs.setupCompleted &&
        lhs.profileImageUrl == rhs.profileImageUrl &&
        lhs.profileImage == rhs.profileImage &&
        lhs.isProfileImageSafe == rhs.isProfileImageSafe &&
        lhs.categories == rhs.categories
        && lhs.chatThreshold == rhs.chatThreshold
        && lhs.notifyOnPublish == rhs.notifyOnPublish
        && lhs.notifyOnFollow == rhs.notifyOnFollow
        && lhs.notifyOnReply == rhs.notifyOnReply
        && lhs.state == rhs.state
    }
}
