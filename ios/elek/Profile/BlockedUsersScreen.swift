import SwiftUI

struct BlockedUsersScreen: View {
    @StateObject private var viewModel = BlockedUsersViewModel()

    var body: some View {
        NavigationView {
            List(viewModel.users) { user in
                HStack {
                    Text(user.name)
                    Spacer()
                    Button(action: {
                        viewModel.unblockUser(user)
                    }) {
                        Text(LocalizedStrings.BlockedUsers.unblock)
                            .foregroundColor(.red)
                    }
                }
                .onAppear {
                    if self.viewModel.users.last?.id == user.id {
                        self.viewModel.fetchBlockedUsers(before: user.id)
                    }
                }
            }
            .navigationTitle(LocalizedStrings.BlockedUsers.blockedUsersTitle)
            .onAppear {
                if viewModel.users.isEmpty {
                    viewModel.fetchBlockedUsers()
                }
            }
            .refreshable {
                await viewModel.refreshBlockedUsers()
            }
        }
    }
}

class BlockedUsersViewModel: ObservableObject {
    @Published var users: [BlockedUser] = []
    private var isLoading = false
    private var canLoadMore = true

    @MainActor
    func refreshBlockedUsers() async {
        guard !isLoading else { return }
        isLoading = true

        let after = users.first?.id

        ApiService.shared.getBlockedUsers(after: after) { result in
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

    func fetchBlockedUsers(before: String? = nil) {
        guard !isLoading, canLoadMore else { return }
        isLoading = true

        ApiService.shared.getBlockedUsers(before: before) { result in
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

    func unblockUser(_ user: BlockedUser) {
        ApiService.shared.unblockUser(userId: user.blockedUserId) { result in
            switch result {
            case .success:
                if let index = self.users.firstIndex(where: { $0.id == user.id }) {
                    self.users.remove(at: index)
                }
            case let .failure(error):
                print(error.localizedDescription)
            }
        }
    }
}

struct BlockedUsersScreen_Previews: PreviewProvider {
    static var previews: some View {
        BlockedUsersScreen()
    }
}
