import SwiftUI

struct ProfileView: View {
    let userId: String
    @State private var profile: Profile?
    @State private var isLoading = true
    @State private var errorMessage: String?
    @State private var isUserNotFound = false
    @State private var messageContent: String = ""
    @EnvironmentObject var navigationState: NavigationState
    @EnvironmentObject var userStore: UserStore
    @State private var showMessageInput: Bool = false

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(spacing: 12) {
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
                            RaisedButtonLabel(title: LocalizedStrings.Profile.viewBadges, backgroundColor: Color.blue)
                        }
                        .padding(.horizontal, 24)

                        RaisedButton(
                            title: profile.isFollowing ? LocalizedStrings.Common.unfollow : LocalizedStrings.Profile.follow,
                            backgroundColor: Color.purple
                        ) {
                            toggleFollow()
                        }
                        .padding(.horizontal, 24)
                    }
                }
                .padding(.top, 16)
                .padding(.bottom, 8)
            }

            // Bottom area: nothing for self-profile; if chat exists show Open Chat button; otherwise show Send Message button and optionally the input
            Group {
                if let profile = profile {
                    // don't show messaging UI on own profile
                    if userStore.user?.id == userId {
                        EmptyView()
                    } else if let chatId = profile.chatId, !chatId.isEmpty {
                        RaisedButton(title: LocalizedStrings.Profile.openChat, backgroundColor: Color.blue) {
                            navigationState.chatIdToNavigate = chatId
                            navigationState.navigateToChat = true
                        }
                        .padding(.horizontal, 24)
                        .padding(.bottom, 8)
                    } else {
                        if showMessageInput {
                            InputBarView(
                                placeholder: LocalizedStrings.ChatDetail.enterMessage,
                                text: $messageContent,
                                maxLength: 500,
                                lineLimit: 5,
                                filled: true,
                                strokeColor: Color(.separator),
                                onSend: {
                                    let text = messageContent.trimmingCharacters(in: .whitespacesAndNewlines)
                                    guard !text.isEmpty else { return }
                                    ApiService.shared.createChat(with: userId, message: text) { result in
                                        switch result {
                                        case let .success(response):
                                            // update local profile with chat id so UI switches to Open Chat
                                            var updated = profile
                                            updated.chatId = response.id
                                            self.profile = updated
                                            navigationState.chatIdToNavigate = response.id
                                            navigationState.navigateToChat = true
                                            messageContent = ""
                                            showMessageInput = false
                                        case let .failure(error):
                                            self.errorMessage = error.localizedDescription
                                        }
                                    }
                                }
                            )
                            .padding(.bottom, 8)
                        } else {
                            RaisedButton(title: LocalizedStrings.Profile.sendMessage, backgroundColor: Color.purple) {
                                withAnimation {
                                    showMessageInput = true
                                }
                            }
                            .padding(.horizontal, 24)
                            .padding(.bottom, 8)
                        }
                    }
                }
            }
        }
        .background(Color(UIColor.systemBackground))
        .onAppear(perform: fetchProfile)
        .navigationTitle("Profile")
        .ignoresSafeArea(.keyboard, edges: .bottom)
    }

    private func fetchProfile() {
        ApiService.shared.fetchProfile(userId: userId) { result in
            isLoading = false
            switch result {
            case var .success(profile):
                ApiService.shared.fetchSimilarity(userId: self.userId) { result in
                    switch result {
                    case let .success(similarity):
                        profile.similarity = similarity.similarity
                        self.profile = profile
                    case .failure:
                        self.profile = profile
                    }
                }
            case let .failure(error):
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
                case let .failure(error):
                    self.errorMessage = error.localizedDescription
                }
            }
        } else {
            ApiService.shared.follow(type: "user", parentId: userId) { result in
                switch result {
                case .success:
                    profile.isFollowing = true
                    self.profile = profile
                case let .failure(error):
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
