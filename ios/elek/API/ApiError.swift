import Foundation

struct ApiError: Decodable, LocalizedError {
    let message: String
    let code: String?
    let data: BadgeErrorData?

    var errorDescription: String? {
        return message
    }
}

struct BadgeErrorData: Decodable, Identifiable {
    let id = UUID()
    let mustHave: [String]?
    let mustNotHave: [String]?

    private enum CodingKeys: String, CodingKey {
        case mustHave, mustNotHave
    }
}

struct EmptyResponse: Decodable {}
