import SwiftUI

struct FollowingScreen: View {
    @StateObject private var viewModel = FollowingViewModel()

    var body: some View {
        NavigationView {
            List {
                ForEach(viewModel.users) { user in
                    NavigationLink(destination: ProfileView(userId: user.userId)) {
                        HStack {
                            ProfileImageView(imageUrl: user.profileImage, size: 40, useThumbnail: true)
                            VStack(alignment: .leading) {
                                Text(user.name)
                                    .font(.headline)
                                Text(String(format: LocalizedStrings.Account.age, user.age))
                                    .font(.subheadline)
                            }
                            Spacer()
                            Button(action: {
                                viewModel.unfollowUser(userId: user.id)
                            }) {
                                Text(LocalizedStrings.Following.unfollow)
                                    .font(.subheadline)
                                    .foregroundColor(.red)
                            }
                        }
                    }
                    .onAppear {
                        if self.viewModel.users.last?.id == user.id {
                            self.viewModel.fetchFollowingUsers(before: user.id)
                        }
                    }
                }
            }
            .navigationTitle(LocalizedStrings.Following.followingTitle)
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
}


struct FollowingScreen_Previews: PreviewProvider {
    static var previews: some View {
        FollowingScreen()
    }
}
