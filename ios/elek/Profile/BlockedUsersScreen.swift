import SwiftUI

struct BlockedUsersScreen: View {
    @StateObject private var viewModel = BlockedUsersViewModel()

    var body: some View {
        NavigationView {
            VStack(spacing: 0) {
                ElekScreenHeader(title: LocalizedStrings.BlockedUsers.blockedUsersTitle, accent: ElekColor.peach)

                List(viewModel.users) { user in
                    PastelCard(padding: ElekSpacing.lg) {
                        HStack(spacing: ElekSpacing.md) {
                            ProfileImageView(imageUrl: user.profileImage, size: 40, useThumbnail: true, ring: true)
                            Text(user.name)
                                .font(.elekRowTitle)
                                .foregroundColor(ElekColor.ink)
                            Spacer(minLength: ElekSpacing.sm)
                            Button(action: {
                                viewModel.unblockUser(user)
                            }) {
                                Text(LocalizedStrings.BlockedUsers.unblock)
                                    .font(.elekButton)
                                    .foregroundColor(ElekColor.error)
                                    .padding(.horizontal, ElekSpacing.md)
                                    .padding(.vertical, ElekSpacing.xs)
                                    .background(Capsule().fill(ElekColor.peachMist))
                            }
                            .buttonStyle(PlainButtonStyle())
                        }
                    }
                    .onAppear {
                        if self.viewModel.users.last?.id == user.id {
                            self.viewModel.fetchBlockedUsers(before: user.id)
                        }
                    }
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
                    .listRowInsets(EdgeInsets(top: ElekSpacing.xs, leading: ElekSpacing.lg, bottom: ElekSpacing.xs, trailing: ElekSpacing.lg))
                }
                .listStyle(.plain)
                .scrollContentBackground(.hidden)
            }
            .elekCanvas()
            // Pushed screen: the bar keeps the back arrow, the header owns the title.
            .navigationTitle("")
            .navigationBarTitleDisplayMode(.inline)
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
