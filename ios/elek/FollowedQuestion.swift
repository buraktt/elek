import Foundation

struct FollowedQuestion: Identifiable, Decodable {
    let id: String
    let questionId: String
    let label: String
}
