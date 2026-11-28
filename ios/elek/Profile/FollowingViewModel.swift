import SwiftUI

class FollowingViewModel: ObservableObject {
    @Published var users: [FollowedUser] = []
    private var isLoading = false
    private var canLoadMore = true

    @MainActor
    func refreshFollowingUsers() async {
        guard !isLoading else { return }
        isLoading = true

        let after = users.first?.id

        ApiService.shared.getFollowingUsers(after: after) { result in
            self.isLoading = false
            switch result {
            case let .success(newUsers):
                if !newUsers.isEmpty {
                    self.users.insert(contentsOf: newUsers, at: 0)
                }
            case let .failure(error):
                print(error.localizedDescription)
            }
        }
    }

    func fetchFollowingUsers(before: String? = nil) {
        guard !isLoading, canLoadMore else { return }
        isLoading = true

        ApiService.shared.getFollowingUsers(before: before) { result in
            self.isLoading = false
            switch result {
            case let .success(newUsers):
                if newUsers.isEmpty {
                    self.canLoadMore = false
                    return
                }
                if before == nil {
                    self.users = newUsers
                } else {
                    self.users.append(contentsOf: newUsers)
                }
            case let .failure(error):
                print(error.localizedDescription)
            }
        }
    }

    func unfollowUser(userId: String) {
        ApiService.shared.unfollow(type: "user", parent: userId) { result in
            switch result {
            case .success:
                self.users.removeAll { $0.userId == userId }
            case let .failure(error):
                print(error.localizedDescription)
            }
        }
    }
}
