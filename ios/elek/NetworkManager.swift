import Foundation

struct NetworkManager {
    static func fetchUser(completion: @escaping (Result<User, Error>) -> Void) {
        let url = URL(string: "http://localhost:8080/user/me")!
        var request = URLRequest(url: url)
        request.setValue("Bearer \(TokenStorage.shared.getAccessToken() ?? "")", forHTTPHeaderField: "Authorization")

        URLSession.shared.dataTask(with: request) { data, response, error in
            if let error = error {
                completion(.failure(error))
                return
            }

            guard let data = data else {
                completion(.failure(NSError(domain: "NetworkManager", code: 0, userInfo: [NSLocalizedDescriptionKey: "No data received"])))
                return
            }

            do {
                let user = try JSONDecoder().decode(User.self, from: data)
                completion(.success(user))
            } catch {
                completion(.failure(error))
            }
        }.resume()
    }
}
