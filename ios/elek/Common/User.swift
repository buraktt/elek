import Foundation


import Foundation

struct User: Codable, Equatable {
    let id: String
    let name: String
    let birthday: String?
    let orientation: String?
    let registrationCompleted: Bool
    let setupCompleted: Bool
    var categories: [String]?
    let profileImageUrl: String?
    var profileImage: String?
    var isProfileImageSafe: Bool?

    static func == (lhs: User, rhs: User) -> Bool {
        lhs.id == rhs.id &&
        lhs.name == rhs.name &&
        lhs.birthday == rhs.birthday &&
        lhs.orientation == rhs.orientation &&
        lhs.registrationCompleted == rhs.registrationCompleted &&
        lhs.setupCompleted == rhs.setupCompleted &&
        lhs.profileImageUrl == rhs.profileImageUrl &&
        lhs.profileImage == rhs.profileImage &&
        lhs.isProfileImageSafe == rhs.isProfileImageSafe &&
        lhs.categories == rhs.categories
    }
}
