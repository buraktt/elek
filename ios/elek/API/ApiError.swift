import Foundation

struct ApiError: Decodable, LocalizedError {
    let message: String
    let code: String?
    let data: BadgeErrorData?

    var errorDescription: String? {
        return message
    }
}

struct BadgeErrorData: Decodable {
    let mustHave: [String]?
    let mustNotHave: [String]?
}

struct EmptyResponse: Decodable {}
