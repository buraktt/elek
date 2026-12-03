import SwiftUI

struct FollowingScreen: View {
    @StateObject private var viewModel = FollowingViewModel()

    var body: some View {
        VStack(spacing: 0) {
            ElekScreenHeader(title: LocalizedStrings.Following.followingTitle, accent: ElekColor.blue)

            List {
                ForEach(viewModel.users) { user in
                    NavigationLink(destination: ProfileView(userId: user.userId)) {
                        PastelCard(padding: ElekSpacing.lg) {
                            HStack(spacing: ElekSpacing.md) {
                                ProfileImageView(imageUrl: user.profileImage, size: 40, useThumbnail: true, ring: true)
                                VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                                    Text(user.name)
                                        .font(.elekRowTitle)
                                        .foregroundColor(ElekColor.ink)
                                    Text(String(format: LocalizedStrings.Account.age, user.age))
                                        .font(.elekBodySmall)
                                        .foregroundColor(ElekColor.inkSoft)
                                }
                                Spacer(minLength: ElekSpacing.sm)
                            }
                        }
                    }
                    .buttonStyle(PlainButtonStyle())
                    .swipeActions(edge: .trailing) {
                        Button(role: .destructive) {
                            viewModel.unfollowUser(userId: user.userId)
                        } label: {
                            Image(systemName: "trash")
                        }
                    }
                    .onAppear {
                        if self.viewModel.users.last?.id == user.id {
                            self.viewModel.fetchFollowingUsers(before: user.id)
                        }
                    }
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
                    .listRowInsets(EdgeInsets(top: ElekSpacing.xs, leading: ElekSpacing.lg, bottom: ElekSpacing.xs, trailing: ElekSpacing.lg))
                }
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
                viewModel.fetchFollowingUsers()
            }
        }
        .refreshable {
            await viewModel.refreshFollowingUsers()
        }
    }
}

struct FollowingScreen_Previews: PreviewProvider {
    static var previews: some View {
        FollowingScreen()
    }
}
