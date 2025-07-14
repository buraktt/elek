import Foundation

struct MyVotedQuestionsResponse: Codable {
    let questions: [Question]
    let currentPage: Int
    let totalPages: Int
}
