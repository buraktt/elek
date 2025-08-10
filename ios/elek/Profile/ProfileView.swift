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
                ErrorView(imageName: "wind", message: "User not found.")
            } else if let errorMessage = errorMessage {
                ErrorView(imageName: "wind", message: errorMessage)
            } else if let profile = profile {
                ProfileImageView(imageUrl: profile.profileImage, size: 150)

                Text("\(profile.name), \(profile.age)")
                    .font(.system(size: 24, weight: .bold))
                    .foregroundColor(Color.primary)

                if let similarity = profile.similarity, similarity > 0 {
                    VStack(alignment: .leading, spacing: 6) {
                    Text("Similarity Score")
                        .font(.system(size: 16, weight: .medium))
                        .foregroundColor(Color.primary)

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
                }
                .padding(.horizontal, 16)
                .padding(.top, 8)

                NavigationLink(destination: BadgesScreen(userId: userId)) {
                    Text("View Badges")
                        .font(Font.custom("HelvetiHand", size: 25))
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color.blue)
                        .foregroundColor(Color(UIColor.systemBackground))
                        .cornerRadius(12)
                }
                .padding(.horizontal, 24)

                Button(action: {
                    toggleFollow()
                }) {
                    Text(profile.isFollowing ? LocalizedStrings.Profile.unfollow : LocalizedStrings.Profile.follow)
                    .font(Font.custom("HelvetiHand", size: 25))
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color.purple)
                    .foregroundColor(Color(UIColor.systemBackground))
                    .cornerRadius(12)
                }
                .padding(.horizontal, 24)
            }
        }
        .background(Color(UIColor.systemBackground))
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
                .font(Font.custom("HelvetiHand", size: 20))
                .foregroundColor(Color.primary)
            Text(label)
                .font(Font.custom("HelvetiHand", size: 14))
                .foregroundColor(Color.purple.opacity(0.8))
        }
        .frame(maxWidth: .infinity)
        .padding()
        .background(Color(UIColor.systemBackground))
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .stroke(Color.primary.opacity(0.2), lineWidth: 1)
        )
        .cornerRadius(12)
    }
}
