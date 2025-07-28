import Foundation

struct User: Codable, Equatable, Identifiable {
    let id: String
    let name: String
    let birthday: String?
    let orientation: String?
    let registrationCompleted: Bool
    let setupCompleted: Bool
    var categories: [UserCategory]?
    let profileImageUrl: String?
    var profileImage: String?
    var isProfileImageSafe: Bool?
    var isBlocked: Bool = false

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
        lhs.isBlocked == rhs.isBlocked &&
        lhs.categories?.count == rhs.categories?.count &&
        (lhs.categories ?? []).elementsEqual(rhs.categories ?? [], by: { cat1, cat2 in
            cat1.id == cat2.id
        })
    }
}
