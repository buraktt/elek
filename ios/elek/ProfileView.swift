import SwiftUI

struct ProfileView: View {
    let userId: String
    @State private var profile: Profile?
    @State private var isLoading = true
    @State private var errorMessage: String?

    var body: some View {
        VStack {
            if isLoading {
                ProgressView()
            } else if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            } else if let profile = profile {
                AsyncImage(url: URL(string: profile.profileImage)) { image in
                    image.resizable()
                } placeholder: {
                    ProgressView()
                }
                .frame(width: 100, height: 100)
                .clipShape(Circle())

                Text(profile.name)
                    .font(.title)
                Text("Age: \(profile.age)")
                Text("Comments: \(profile.comments)")
                Text("Likes: \(profile.likes)")
                Text("Dislikes: \(profile.dislikes)")
                Text("Votes: \(profile.votes)")

                Button(action: {
                    toggleFollow()
                }) {
                    Text(profile.isFollowing ? LocalizedStrings.Profile.unfollow : LocalizedStrings.Profile.follow)
                        .padding()
                        .background(profile.isFollowing ? Color.gray : Color.blue)
                        .foregroundColor(.white)
                        .cornerRadius(8)
                }
            }
        }
        .onAppear(perform: fetchProfile)
        .navigationTitle("Profile")
    }

    private func fetchProfile() {
        if let cachedProfile = UserStore.shared.getProfile(userId: userId) {
            self.profile = cachedProfile
            self.isLoading = false
            return
        }

        ApiService.shared.fetchProfile(userId: userId) { result in
            isLoading = false
            switch result {
            case .success(let profile):
                self.profile = profile
                UserStore.shared.saveProfile(profile)
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func toggleFollow() {
        guard var profile = profile else { return }

        if profile.isFollowing {
            ApiService.shared.unfollow(userId: userId) { result in
                switch result {
                case .success:
                    profile.isFollowing = false
                    self.profile = profile
                    UserStore.shared.saveProfile(profile)
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        } else {
            ApiService.shared.follow(userId: userId) { result in
                switch result {
                case .success:
                    profile.isFollowing = true
                    self.profile = profile
                    UserStore.shared.saveProfile(profile)
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }
}
