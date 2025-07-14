import Foundation

struct ApiError: Decodable, LocalizedError {
    let message: String

    var errorDescription: String? {
        return message
    }
}

struct EmptyResponse: Decodable {}
