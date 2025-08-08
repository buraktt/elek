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
                ProfileImageView(imageUrl: profile.profileImage, size: 150)

                Text("\(profile.name), \(profile.age)")
                    .font(.system(size: 24, weight: .bold))
                    .foregroundColor(.black)

                if let similarity = profile.similarity, similarity > 0 {
                                    VStack(alignment: .leading, spacing: 6) {
                    Text("Similarity Score")
                        .font(.system(size: 16, weight: .medium))
                        .foregroundColor(.black)

                    ProgressView(value: similarity)
                        .accentColor(Color.purple)
                        .tint(Color.purple)
                }
                .padding(.horizontal, 16)
                }



                // Stats Grid
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 16), count: 3), spacing: 16) {
                StatCard(number: profile.votes, label: "Votes")
                StatCard(number: profile.likes, label: "Likes")
                StatCard(number: profile.dislikes, label: "Dislikes")
                StatCard(number: profile.comments, label: "Comments")
                // StatCard(number: profile.questions, label: "Questions")
                // StatCard(number: profile.followers, label: "Followers")
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)

                // Text("Comments: \(profile.comments)")
                // Text("Likes: \(profile.likes)")
                // Text("Dislikes: \(profile.dislikes)")
                // Text("Votes: \(profile.votes)")
                // if let similarity = profile.similarity, similarity > 0 {
                //     Text("Similarity: \(Int(similarity))%")
                // } else {
                //     Text("Similarity: ?")
                // }

                Button(action: {
                    toggleFollow()
                }) {
                    Text(profile.isFollowing ? LocalizedStrings.Profile.unfollow : LocalizedStrings.Profile.follow)
                    .font(.system(size: 18, weight: .medium))
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color.purple)
                    .foregroundColor(.white)
                    .cornerRadius(12)
            }
            .padding(.horizontal, 24)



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

struct StatCard: View {
    var number: Int
    var label: String
    
    var body: some View {
        VStack(spacing: 4) {
            Text("\(number)")
                .font(.system(size: 20, weight: .bold))
                	.fontDesign(.monospaced)

                .foregroundColor(.black)
            Text(label)
                .font(.system(size: 14))
                .foregroundColor(Color.purple.opacity(0.8))
                	.fontDesign(.monospaced)

        }
        .frame(maxWidth: .infinity)
        .padding()
        .background(Color.white)
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .stroke(Color.black.opacity(0.2), lineWidth: 1) // Border
        )
        .cornerRadius(12)
    }
}
