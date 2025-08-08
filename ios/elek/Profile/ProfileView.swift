import SwiftUI

struct ProfileView: View {
    let userId: String
    @State private var profile: Profile?
    @State private var isLoading = true
    @State private var errorMessage: String?
    @State private var isUserNotFound = false

    var body: some View {
        VStack {
            if isLoading {
                ProgressView()
            } else if isUserNotFound {
                ErrorView(imageName: "user-not-found", message: "User not found.")
            } else if let errorMessage = errorMessage {
                ErrorView(imageName: "user-not-found", message: errorMessage)
            } else if let profile = profile {
                ProfileImageView(imageUrl: profile.profileImage, size: 100)
                Text(profile.name)
                    .font(.title)
                Text("Age: \(profile.age)")
                Text("Comments: \(profile.comments)")
                Text("Likes: \(profile.likes)")
                Text("Dislikes: \(profile.dislikes)")
                Text("Votes: \(profile.votes)")
                if let similarity = profile.similarity, similarity > 0 {
                    Text("Similarity: \(Int(similarity * 100))%")
                } else {
                    Text("Similarity: ?")
                }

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
        ApiService.shared.fetchProfile(userId: userId) { result in
            isLoading = false
            switch result {
            case .success(var profile):
                ApiService.shared.fetchSimilarity(userId: self.userId) { result in
                    switch result {
                    case .success(let similarity):
                        profile.similarity = similarity.similarity
                        self.profile = profile
                    case .failure:
                        self.profile = profile
                    }
                }
            case .failure(let error):
                if let apiError = error as? ApiError, apiError.code == "USER_NOT_FOUND" {
                    self.isUserNotFound = true
                } else {
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    private func toggleFollow() {
        guard var profile = profile else { return }

        if profile.isFollowing {
            ApiService.shared.unfollow(type: "user", parent: userId) { result in
                switch result {
                case .success:
                    profile.isFollowing = false
                    self.profile = profile
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        } else {
            ApiService.shared.follow(type: "user", parentId: userId) { result in
                switch result {
                case .success:
                    profile.isFollowing = true
                    self.profile = profile
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }
}
