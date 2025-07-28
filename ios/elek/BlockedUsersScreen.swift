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
                        viewModel.toggleBlock(for: user)
                    }) {
                        Text(user.isBlocked ? LocalizedStrings.BlockedUsers.unblock : LocalizedStrings.BlockedUsers.block)
                            .foregroundColor(user.isBlocked ? .red : .green)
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
            case .success(let newUsers):
                if !newUsers.isEmpty {
                    self.users.insert(contentsOf: newUsers, at: 0)
                }
            case .failure(let error):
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
            case .success(let newUsers):
                if newUsers.isEmpty {
                    self.canLoadMore = false
                    return
                }
                if before == nil {
                    self.users = newUsers
                } else {
                    self.users.append(contentsOf: newUsers)
                }
            case .failure(let error):
                print(error.localizedDescription)
            }
        }
    }

    func toggleBlock(for user: BlockedUser) {
        if user.isBlocked {
            ApiService.shared.unblockUser(userId: user.id) { result in
                switch result {
                case .success:
                    if let index = self.users.firstIndex(where: { $0.id == user.id }) {
                        self.users.remove(at: index)
                    }
                case .failure(let error):
                    print(error.localizedDescription)
                }
            }
        } else {
            ApiService.shared.blockUser(userId: user.id) { result in
                switch result {
                case .success:
                    if let index = self.users.firstIndex(where: { $0.id == user.id }) {
                        self.users[index].isBlocked = true
                    }
                case .failure(let error):
                    print(error.localizedDescription)
                }
            }
        }
    }
}

struct BlockedUsersScreen_Previews: PreviewProvider {
    static var previews: some View {
        BlockedUsersScreen()
    }
}
