import Foundation

struct Reaction: Encodable {
    let type: String
    let parent: String
    let reaction: String
}

struct ReactionResponse: Decodable {
    let parent: String
    let likes: Int
    let dislikes: Int
}

struct FeedCount: Decodable {
    let count: Int
}

struct LoginWithGoogleResponse: Decodable {
    let accessToken: String
    let refreshToken: String
}

struct LoginWithAppleResponse: Decodable {
    let accessToken: String
    let refreshToken: String
}

struct CreateChatResponse: Decodable {
    let id: String
}

/// Similar user returned by /user/similar
struct SimilarUser: Decodable, Identifiable {
    let id: String
    let name: String
    let age: Int
}

class ApiService {
    static let shared = ApiService()
    private var isRefreshing = false
    private var requestsToRetry: [() -> Void] = []

    private init() {}

    func fetchUser(completion: @escaping (Result<User, Error>) -> Void) {
        request(endpoint: "/user/me", method: "GET", body: Data?.none, completion: completion)
    }

    func loginWithGoogle(idToken: String, completion: @escaping (Result<LoginWithGoogleResponse, Error>) -> Void) {
        let requestBody = ["idToken": idToken]
        guard let body = try? JSONSerialization.data(withJSONObject: requestBody) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/user/loginWithGoogle", method: "POST", body: body, completion: completion)
    }

    /// `fullName` is only available on the first Apple authorization; Apple leaves it out of the ID token.
    func loginWithApple(
        idToken: String,
        authorizationCode: String,
        fullName: String? = nil,
        completion: @escaping (Result<LoginWithAppleResponse, Error>) -> Void
    ) {
        var requestBody = ["idToken": idToken, "authorizationCode": authorizationCode]
        if let fullName, !fullName.isEmpty {
            requestBody["fullName"] = fullName
        }
        guard let body = try? JSONSerialization.data(withJSONObject: requestBody) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/user/loginWithApple", method: "POST", body: body, completion: completion)
    }

    func registerDevice(deviceToken: String, deviceId: String, platform: String, completion: @escaping (Result<Void, Error>) -> Void) {
        let requestBody = ["deviceToken": deviceToken, "device": deviceId, "platform": platform]
        guard let body = try? JSONSerialization.data(withJSONObject: requestBody) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/device/register", method: "POST", body: body) { (result: Result<EmptyResponse, Error>) in
            switch result {
            case .success:
                completion(.success(()))
            case let .failure(error):
                completion(.failure(error))
            }
        }
    }

    func unregisterDevice(deviceId: String, completion: @escaping (Result<Void, Error>) -> Void) {
        let requestBody = ["device": deviceId]
        guard let body = try? JSONSerialization.data(withJSONObject: requestBody) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/device/unregister", method: "POST", body: body) { (result: Result<EmptyResponse, Error>) in
            switch result {
            case .success:
                completion(.success(()))
            case let .failure(error):
                completion(.failure(error))
            }
        }
    }

    func fetchProfile(userId: String, completion: @escaping (Result<Profile, Error>) -> Void) {
        request(endpoint: "/user/\(userId)", method: "GET", body: Data?.none, completion: completion)
    }

    func fetchSimilarity(userId: String, completion: @escaping (Result<Similarity, Error>) -> Void) {
        request(endpoint: "/user/\(userId)/similarity", method: "GET", body: Data?.none, completion: completion)
    }

    func fetchBadges(userId: String, completion: @escaping (Result<[Badge], Error>) -> Void) {
        request(endpoint: "/badge/\(userId)", method: "GET", body: Data?.none, completion: completion)
    }

    func updateUserInfo(updateInfo: [String: String], completion: @escaping (Result<User, Error>) -> Void) {
        guard let body = try? JSONSerialization.data(withJSONObject: updateInfo) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/user/updateInfo", method: "POST", body: body, completion: completion)
    }

    /// The profile step after the first login: stores the name and ends the `profile` state.
    func completeProfile(name: String, completion: @escaping (Result<User, Error>) -> Void) {
        guard let body = try? JSONSerialization.data(withJSONObject: ["name": name]) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/user/completeProfile", method: "POST", body: body, completion: completion)
    }

    func listCategories(completion: @escaping (Result<[Category], Error>) -> Void) {
        request(endpoint: "/category/listCategories", method: "GET", body: Data?.none, completion: completion)
    }

    func updateCategories(categories: [String], isOnboarding: Bool, completion: @escaping (Result<[String], Error>) -> Void) {
        var requestBody: [String: Any] = ["categories": categories]
        requestBody["isOnboarding"] = isOnboarding
        guard let body = try? JSONSerialization.data(withJSONObject: requestBody) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }

        request(endpoint: "/user/updateCategories", method: "POST", body: body) { (result: Result<UpdateCategoriesResponse, Error>) in
            switch result {
            case let .success(response):
                completion(.success(response.categories))
            case let .failure(error):
                completion(.failure(error))
            }
        }
    }

    func getNextQuestion(completion: @escaping (Result<Question, Error>) -> Void) {
        request(endpoint: "/question/getNextQuestion", method: "GET", body: Data?.none, completion: completion)
    }

    /// `nil` when the user has not answered a question yet (the API answers `null`).
    func getLastQuestion(completion: @escaping (Result<Question?, Error>) -> Void) {
        request(endpoint: "/question/getLastQuestion", method: "GET", body: Data?.none, completion: completion)
    }

    func getQuestion(id: String, completion: @escaping (Result<Question, Error>) -> Void) {
        request(endpoint: "/question/\(id)", method: "GET", body: Data?.none, completion: completion)
    }

    func getQuestionForVote(id: String, completion: @escaping (Result<Question, Error>) -> Void) {
        request(endpoint: "/question/\(id)/forVote", method: "GET", body: Data?.none, completion: completion)
    }

    func saveVote(questionId: String, choiceId: String?, completion: @escaping (Result<Void, Error>) -> Void) {
        var requestBody: [String: Any] = ["questionId": questionId]
        if let choiceId = choiceId {
            requestBody["choiceId"] = choiceId
        }

        guard let body = try? JSONSerialization.data(withJSONObject: requestBody) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }

        request(endpoint: "/vote/saveVote", method: "POST", body: body) { (result: Result<EmptyResponse, Error>) in
            switch result {
            case .success:
                completion(.success(()))
            case let .failure(error):
                completion(.failure(error))
            }
        }
    }

    func getFeed(before: String? = nil, after: String? = nil, completion: @escaping (Result<[FeedItem], Error>) -> Void) {
        var endpoint = "/feed/list"
        var queryItems: [URLQueryItem] = []
        if let before = before {
            queryItems.append(URLQueryItem(name: "before", value: before))
        }
        if let after = after {
            queryItems.append(URLQueryItem(name: "after", value: after))
        }
        if !queryItems.isEmpty {
            var urlComponents = URLComponents(string: endpoint)!
            urlComponents.queryItems = queryItems
            endpoint = urlComponents.url!.absoluteString
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none, completion: completion)
    }

    func getFeedCount(after: String?, completion: @escaping (Result<Int, Error>) -> Void) {
        var endpoint = "/feed/count"
        if let after = after {
            endpoint += "?after=\(after)"
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none) { (result: Result<FeedCount, Error>) in
            switch result {
            case let .success(feedCount):
                completion(.success(feedCount.count))
            case let .failure(error):
                completion(.failure(error))
            }
        }
    }

    func getMyVotes(before: String? = nil, after: String? = nil, completion: @escaping (Result<[Vote], Error>) -> Void) {
        var endpoint = "/vote/getMyVotes"
        var queryItems: [URLQueryItem] = []
        if let before = before {
            queryItems.append(URLQueryItem(name: "before", value: before))
        }
        if let after = after {
            queryItems.append(URLQueryItem(name: "after", value: after))
        }
        if !queryItems.isEmpty {
            var urlComponents = URLComponents(string: endpoint)!
            urlComponents.queryItems = queryItems
            endpoint = urlComponents.url!.absoluteString
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none, completion: completion)
    }

    func getVoters(choiceId: String, before: String? = nil, completion: @escaping (Result<[Voter], Error>) -> Void) {
        var endpoint = "/vote/\(choiceId)/voters"
        if let before = before {
            endpoint += "?before=\(before)"
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none, completion: completion)
    }

    func createReaction(type: String, parent: String, reaction: String, completion: @escaping (Result<ReactionResponse?, Error>) -> Void) {
        let reactionBody = Reaction(type: type, parent: parent, reaction: reaction)
        guard let body = try? JSONEncoder().encode(reactionBody) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }

        request(endpoint: "/reaction/create", method: "POST", body: body) { (result: Result<ReactionResponse, Error>) in
            switch result {
            case let .success(response):
                completion(.success(response))
            case let .failure(error):
                if (error as NSError).code == 0 {
                    completion(.success(nil))
                } else {
                    completion(.failure(error))
                }
            }
        }
    }

    func getComments(type: String, parent: String, before: String?, completion: @escaping (Result<[Comment], Error>) -> Void) {
        var endpoint = "/comment/\(type)/\(parent)"
        if let before = before {
            endpoint += "?before=\(before)"
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none, completion: completion)
    }

    func createComment(type: String, parent: String, text: String, completion: @escaping (Result<Comment, Error>) -> Void) {
        let commentData = ["type": type, "parent": parent, "text": text]
        guard let body = try? JSONSerialization.data(withJSONObject: commentData) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/comment/create", method: "POST", body: body, completion: completion)
    }

    func getChats(before: String?, completion: @escaping (Result<[Chat], Error>) -> Void) {
        var endpoint = "/chats"
        if let before = before {
            endpoint += "?before=\(before)"
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none, completion: completion)
    }

    func createChat(with userId: String, message: String, completion: @escaping (Result<CreateChatResponse, Error>) -> Void) {
        let body: [String: String] = ["with": userId, "message": message]
        guard let bodyData = try? JSONEncoder().encode(body) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }

        request(endpoint: "/chat/create", method: "POST", body: bodyData, completion: completion)
    }

    func getChat(chatId: String, completion: @escaping (Result<Chat, Error>) -> Void) {
        request(endpoint: "/chat/\(chatId)", method: "GET", body: Data?.none, completion: completion)
    }

    func viewChat(chatId: String, completion: @escaping (Result<EmptyResponse, Error>) -> Void) {
        request(endpoint: "/chat/\(chatId)/view", method: "POST", body: Data?.none, completion: completion)
    }

    func getMessages(chatId: String, before: String?, completion: @escaping (Result<[Message], Error>) -> Void) {
        var endpoint = "/chat/\(chatId)/messages"
        if let before = before {
            endpoint += "?before=\(before)"
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none, completion: completion)
    }

    /// Fetch similar users
    func getSimilarUsers(completion: @escaping (Result<[SimilarUser], Error>) -> Void) {
        request(endpoint: "/user/similar", method: "GET", body: Data?.none, completion: completion)
    }

    func createMessage(chatId: String, content: String, replyTo: String?, completion: @escaping (Result<Message, Error>) -> Void) {
        var body: [String: String] = ["content": content]
        if let replyTo = replyTo {
            body["replyTo"] = replyTo
        }

        guard let bodyData = try? JSONEncoder().encode(body) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/chat/\(chatId)/messages/create", method: "POST", body: bodyData, completion: completion)
    }

    private func request<T: Decodable>(endpoint: String, method: String, body: Data?, completion: @escaping (Result<T, Error>) -> Void) {
        guard let url = URL(string: Config.apiUrl + endpoint) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid URL"])))
            return
        }

        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue("Bearer \(TokenStorage.shared.getAccessToken() ?? "")", forHTTPHeaderField: "Authorization")
        if let body = body {
            request.httpBody = body
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }

        URLSession.shared.dataTask(with: request) { data, response, error in
            DispatchQueue.main.async {
                if let httpResponse = response as? HTTPURLResponse, httpResponse.statusCode == 401 {
                    self.refreshToken { success in
                        if success {
                            self.request(endpoint: endpoint, method: method, body: body, completion: completion)
                        } else {
                            completion(.failure(NSError(domain: "ApiService", code: 401, userInfo: [NSLocalizedDescriptionKey: "Token refresh failed"])))
                        }
                    }
                    return
                }

                if let error = error {
                    completion(.failure(error))
                    return
                }

                if let httpResponse = response as? HTTPURLResponse, (200 ... 299).contains(httpResponse.statusCode), T.self == EmptyResponse.self {
                    completion(.success(EmptyResponse() as! T))
                    return
                }

                guard let data = data else {
                    completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "No data received from server"])))
                    return
                }

                do {
                    if let httpResponse = response as? HTTPURLResponse {
                        if (200 ... 299).contains(httpResponse.statusCode) {
                            do {
                                let decodedObject = try JSONDecoder().decode(T.self, from: data)
                                completion(.success(decodedObject))
                            } catch let error as DecodingError {
                                if case .valueNotFound = error {
                                    if let emptyArray = [] as? T {
                                        completion(.success(emptyArray))
                                    } else {
                                        completion(.failure(error))
                                    }
                                } else {
                                    completion(.failure(error))
                                }
                            } catch {
                                completion(.failure(NSError(domain: "ApiService", code: 0,
                                                            userInfo: [NSLocalizedDescriptionKey: "Failed to decode response: \(error.localizedDescription)"])))
                            }
                        } else {
                            do {
                                let apiError = try JSONDecoder().decode(ApiError.self, from: data)
                                completion(.failure(apiError))
                            } catch {
                                // If we can't decode the API error, create a generic error with the status code
                                let errorMessage = "Server error (HTTP \(httpResponse.statusCode))"
                                completion(.failure(NSError(domain: "ApiService", code: httpResponse.statusCode,
                                                            userInfo: [NSLocalizedDescriptionKey: errorMessage])))
                            }
                        }
                    } else {
                        completion(.failure(NSError(domain: "ApiService", code: 0,
                                                    userInfo: [NSLocalizedDescriptionKey: "Invalid response from server"])))
                    }
                }
            }
        }.resume()
    }

    private func refreshToken(completion: @escaping (Bool) -> Void) {
        guard !isRefreshing else {
            requestsToRetry.append {
                completion(true)
            }
            return
        }

        isRefreshing = true

        guard let refreshToken = TokenStorage.shared.getRefreshToken(),
              let url = URL(string: Config.apiUrl + "/user/refreshAccessToken")
        else {
            isRefreshing = false
            handleRefreshFailure(completion: completion)
            return
        }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")

        let body = ["refreshToken": refreshToken]
        request.httpBody = try? JSONSerialization.data(withJSONObject: body)

        URLSession.shared.dataTask(with: request) { data, response, error in
            DispatchQueue.main.async {
                self.isRefreshing = false

                if error != nil {
                    self.handleRefreshFailure(completion: completion)
                    return
                }

                if let httpResponse = response as? HTTPURLResponse, (200 ... 299).contains(httpResponse.statusCode) {
                    guard let data = data,
                          let json = try? JSONSerialization.jsonObject(with: data, options: []) as? [String: Any],
                          let accessToken = json["accessToken"] as? String
                    else {
                        self.handleRefreshFailure(completion: completion)
                        return
                    }

                    if let newRefreshToken = json["refreshToken"] as? String {
                        TokenStorage.shared.storeTokens(accessToken: accessToken, refreshToken: newRefreshToken)
                    } else {
                        TokenStorage.shared.storeTokens(accessToken: accessToken, refreshToken: refreshToken)
                    }

                    self.requestsToRetry.forEach { $0() }
                    self.requestsToRetry.removeAll()
                    completion(true)
                } else {
                    self.handleRefreshFailure(completion: completion)
                }
            }
        }.resume()
    }

    private func handleRefreshFailure(completion: @escaping (Bool) -> Void) {
        requestsToRetry.removeAll()
        TokenStorage.shared.clearTokens()
        NotificationCenter.default.post(name: .didFailToRefreshToken, object: nil)
        completion(false)
    }

    func startUpload(completion: @escaping (Result<UploadResponse, Error>) -> Void) {
        request(endpoint: "/user/uploadImage", method: "POST", body: Data?.none, completion: completion)
    }

    func uploadImage(to url: URL, with data: Data, completion: @escaping (Result<Void, Error>) -> Void) {
        var request = URLRequest(url: url)
        request.httpMethod = "PUT"
        request.setValue("image/jpeg", forHTTPHeaderField: "Content-Type")

        URLSession.shared.uploadTask(with: request, from: data) { body, response, error in
            DispatchQueue.main.async {
                if let error = error {
                    completion(.failure(error))
                    return
                }
                guard let httpResponse = response as? HTTPURLResponse, (200 ... 299).contains(httpResponse.statusCode) else {
                    let status = (response as? HTTPURLResponse)?.statusCode ?? 0
                    // The storage answers with an XML error (for example SignatureDoesNotMatch); keep its code.
                    let text = body.flatMap { String(data: $0, encoding: .utf8) } ?? ""
                    let code = text.range(of: "<Code>").flatMap { start in
                        text.range(of: "</Code>").map { String(text[start.upperBound ..< $0.lowerBound]) }
                    } ?? ""
                    let detail = "HTTP \(status) \(code)".trimmingCharacters(in: .whitespaces)
                    completion(.failure(NSError(
                        domain: "ApiService",
                        code: status,
                        userInfo: [NSLocalizedDescriptionKey: "storage rejected the upload (\(detail))"]
                    )))
                    return
                }
                completion(.success(()))
            }
        }.resume()
    }

    func finalizeUpload(imageId: String, completion: @escaping (Result<UpdateProfileImageResponse, Error>) -> Void) {
        let body = ["imageId": imageId]
        guard let bodyData = try? JSONEncoder().encode(body) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/user/finalizeUploadImage", method: "POST", body: bodyData, completion: completion)
    }

    func removeProfileImage(completion: @escaping (Result<EmptyResponse, Error>) -> Void) {
        request(endpoint: "/user/removeProfileImage", method: "POST", body: Data?.none, completion: completion)
    }

    func follow(type: String, parentId: String, completion: @escaping (Result<EmptyResponse, Error>) -> Void) {
        let body = ["type": type, "parent": parentId]
        guard let bodyData = try? JSONEncoder().encode(body) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/following/follow", method: "POST", body: bodyData, completion: completion)
    }

    func unfollow(type: String, parent: String, completion: @escaping (Result<EmptyResponse, Error>) -> Void) {
        let body = ["type": type, "parent": parent]
        guard let bodyData = try? JSONEncoder().encode(body) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/following/unfollow", method: "POST", body: bodyData, completion: completion)
    }

    func getFollowedQuestions(before: String? = nil, after: String? = nil, completion: @escaping (Result<[FollowedQuestion], Error>) -> Void) {
        var endpoint = "/following/question/list"
        var queryItems: [URLQueryItem] = []
        if let before = before {
            queryItems.append(URLQueryItem(name: "before", value: before))
        }
        if let after = after {
            queryItems.append(URLQueryItem(name: "after", value: after))
        }
        if !queryItems.isEmpty {
            var urlComponents = URLComponents(string: endpoint)!
            urlComponents.queryItems = queryItems
            endpoint = urlComponents.url!.absoluteString
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none, completion: completion)
    }

    func getFollowingUsers(before: String? = nil, after: String? = nil, completion: @escaping (Result<[FollowedUser], Error>) -> Void) {
        var endpoint = "/following/user/list"
        var queryItems: [URLQueryItem] = []
        if let before = before {
            queryItems.append(URLQueryItem(name: "before", value: before))
        }
        if let after = after {
            queryItems.append(URLQueryItem(name: "after", value: after))
        }
        if !queryItems.isEmpty {
            var urlComponents = URLComponents(string: endpoint)!
            urlComponents.queryItems = queryItems
            endpoint = urlComponents.url!.absoluteString
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none, completion: completion)
    }

    func getBlockedUsers(before: String? = nil, after: String? = nil, completion: @escaping (Result<[BlockedUser], Error>) -> Void) {
        var endpoint = "/user/blocked_users"
        var queryItems: [URLQueryItem] = []
        if let before = before {
            queryItems.append(URLQueryItem(name: "before", value: before))
        }
        if let after = after {
            queryItems.append(URLQueryItem(name: "after", value: after))
        }
        if !queryItems.isEmpty {
            var urlComponents = URLComponents(string: endpoint)!
            urlComponents.queryItems = queryItems
            endpoint = urlComponents.url!.absoluteString
        }
        request(endpoint: endpoint, method: "GET", body: Data?.none, completion: completion)
    }

    func blockUser(userId: String, completion: @escaping (Result<EmptyResponse, Error>) -> Void) {
        let body = ["blockedUserId": userId]
        guard let bodyData = try? JSONEncoder().encode(body) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/user/block", method: "POST", body: bodyData, completion: completion)
    }

    func unblockUser(userId: String, completion: @escaping (Result<EmptyResponse, Error>) -> Void) {
        let body = ["blockedUserId": userId]
        guard let bodyData = try? JSONEncoder().encode(body) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }
        request(endpoint: "/user/unblock", method: "POST", body: bodyData, completion: completion)
    }

    func deleteAccount(completion: @escaping (Result<Void, Error>) -> Void) {
        request(endpoint: "/user/deleteAccount", method: "DELETE", body: Data?.none) { (result: Result<EmptyResponse, Error>) in
            switch result {
            case .success:
                completion(.success(()))
            case let .failure(error):
                completion(.failure(error))
            }
        }
    }

    func updateCommunicationSettings(
        chatThreshold: Int,
        notifyOnPublish: Bool,
        notifyOnFollow: Bool,
        notifyOnReply: Bool,
        isOnboarding: Bool = false,
        completion: @escaping (Result<User, Error>) -> Void
    ) {
        var body: [String: Any] = [
            "chatThreshold": chatThreshold,
            "notifyOnPublish": notifyOnPublish,
            "notifyOnFollow": notifyOnFollow,
            "notifyOnReply": notifyOnReply,
        ]
        body["isOnboarding"] = isOnboarding

        guard let bodyData = try? JSONSerialization.data(withJSONObject: body) else {
            completion(.failure(NSError(domain: "ApiService", code: 0, userInfo: [NSLocalizedDescriptionKey: "Invalid data"])))
            return
        }

        request(endpoint: "/user/updateCommunicationSettings", method: "POST", body: bodyData, completion: completion)
    }
}

struct UploadResponse: Decodable {
    let id: String
    let signedUrl: String
}
