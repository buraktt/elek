import Foundation


struct User: Codable, Equatable {
    let id: String
    let name: String
    let birthday: String?
    let orientation: String?
    let registrationCompleted: Bool
    let setupCompleted: Bool
    let categories: [Category]?
}
