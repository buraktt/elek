import Foundation


struct User: Codable {
    let id: String
    let name: String
    let registrationCompleted: Bool
    let setupCompleted: Bool
}
