import SwiftUI

struct FollowingScreen: View {
    @StateObject private var viewModel = FollowingViewModel()

    var body: some View {
        NavigationView {
            List {
                ForEach(viewModel.users) { user in
                    NavigationLink(destination: ProfileView(userId: user.userId)) {
                        HStack {
                            if let profileImage = user.profileImage {
                                AsyncImage(url: URL(string: profileImage)) { image in
                                    image.resizable()
                                } placeholder: {
                                    Image(systemName: "person.circle.fill")
                                        .resizable()
                                        .scaledToFit()
                                        .frame(width: 40, height: 40)
                                        .foregroundColor(.gray)
                                }
                                .scaledToFill()
                                .frame(width: 40, height: 40)
                                .clipShape(Circle())
                            } else {
                                Image(systemName: "person.circle.fill")
                                    .resizable()
                                    .scaledToFit()
                                    .frame(width: 40, height: 40)
                                    .foregroundColor(.gray)
                            }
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
