import Foundation

struct UpdateProfileImageResponse: Decodable {
    let profileImage: String?
    let isProfileImageSafe: Bool
}
