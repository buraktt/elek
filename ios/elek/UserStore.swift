import Foundation

class UserStore: ObservableObject {
    static let shared = UserStore()
    @Published var user: User?
    @Published var registrationCompleted = false

    private init() {
        fetchUser()
    }

    func fetchUser() {
        ApiService.shared.fetchUser { [weak self] result in
            DispatchQueue.main.async {
                switch result {
                case .success(let user):
                    self?.user = user
                case .failure(let error):
                    print("Error fetching user: \(error)")
                }
            }
        }
    }
}
