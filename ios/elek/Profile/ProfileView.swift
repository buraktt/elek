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
            ElekScreenHeader(title: LocalizedStrings.Profile.title, accent: ElekColor.pink)

            ScrollView {
                VStack(spacing: ElekSpacing.md) {
                    if isLoading {
                        ProgressView()
                            .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
                            .scaleEffect(1.5)
                            .padding(.top, ElekSpacing.xxl)
                    } else if isUserNotFound {
                        ErrorView(imageName: "wind", message: "User not found.")
                    } else if let errorMessage = errorMessage {
                        ErrorView(imageName: "wind", message: errorMessage)
                    } else if let profile = profile {
                        profileHeader(profile)

                        if let similarity = profile.similarity, similarity > 0 {
                            similarityCard(similarity)
                        }

                        statsCard(profile)

                        RaisedButton(
                            title: profile.isFollowing ? LocalizedStrings.Common.unfollow : LocalizedStrings.Profile.follow,
                            backgroundColor: ElekColor.blue
                        ) {
                            toggleFollow()
                        }
                    }
                }
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.top, ElekSpacing.lg)
                .padding(.bottom, ElekSpacing.sm)
            }

            // Bottom area: nothing for self-profile; if chat exists show Open Chat button; otherwise show Send Message button and optionally the input
            Group {
                if let profile = profile {
                    // don't show messaging UI on own profile
                    if userStore.user?.id == userId {
                        EmptyView()
                    } else if let chatId = profile.chatId, !chatId.isEmpty {
                        RaisedButton(title: LocalizedStrings.Profile.openChat, backgroundColor: ElekColor.blue) {
                            navigationState.chatIdToNavigate = chatId
                            navigationState.navigateToChat = true
                        }
                        .padding(.horizontal, ElekSpacing.xl)
                        .padding(.bottom, ElekSpacing.sm)
                    } else {
                        if showMessageInput {
                            InputBarView(
                                placeholder: LocalizedStrings.ChatDetail.enterMessage,
                                text: $messageContent,
                                maxLength: 500,
                                lineLimit: 5,
                                filled: true,
                                strokeColor: ElekColor.hairline,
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
                            .padding(.horizontal, ElekSpacing.lg)
                            .padding(.bottom, ElekSpacing.sm)
                        } else {
                            RaisedButton(title: LocalizedStrings.Profile.sendMessage, backgroundColor: ElekColor.pink) {
                                withAnimation {
                                    showMessageInput = true
                                }
                            }
                            .padding(.horizontal, ElekSpacing.xl)
                            .padding(.bottom, ElekSpacing.sm)
                        }
                    }
                }
            }
        }
        .elekCanvas()
        .onAppear(perform: fetchProfile)
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .ignoresSafeArea(.keyboard, edges: .bottom)
    }

    /// Ringed avatar on a pink mist card with the name in the hand font and the age underneath.
    private func profileHeader(_ profile: Profile) -> some View {
        PastelCard(tone: ElekColor.pinkMist) {
            VStack(spacing: ElekSpacing.sm) {
                ProfileImageView(imageUrl: profile.profileImage, size: 96, ring: true)
                Text(profile.name)
                    .font(.elekTitle)
                    .foregroundColor(ElekColor.ink)
                    .multilineTextAlignment(.center)
                Text(String(format: LocalizedStrings.Account.age, profile.age))
                    .font(.elekBody)
                    .foregroundColor(ElekColor.inkSoft)
            }
            .frame(maxWidth: .infinity)
        }
    }

    /// How alike the viewer and this person vote: a pink bar on the muted card.
    private func similarityCard(_ similarity: Double) -> some View {
        PastelCard {
            VStack(alignment: .leading, spacing: ElekSpacing.sm) {
                Text(LocalizedStrings.Profile.similarityScore)
                    .font(.elekRowTitle)
                    .foregroundColor(ElekColor.ink)

                ProgressView(value: similarity)
                    .tint(ElekColor.pink)
            }
        }
    }

    /// The four counters of the profile as muted chips inside one card.
    private func statsCard(_ profile: Profile) -> some View {
        PastelCard {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: ElekSpacing.sm), count: 3), spacing: ElekSpacing.sm) {
                StatCard(number: profile.votes, label: LocalizedStrings.Profile.statVotes)
                StatCard(number: profile.likes, label: LocalizedStrings.Profile.statLikes)
                StatCard(number: profile.dislikes, label: LocalizedStrings.Profile.statDislikes)
                StatCard(number: profile.comments, label: LocalizedStrings.Profile.statComments)
                NavigationLink(destination: BadgesScreen(userId: userId)) {
                    StatCard(number: profile.badges, label: LocalizedStrings.Profile.statBadges)
                }
                .buttonStyle(.plain)
            }
        }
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

/// One counter of the profile: hand-font number on a muted chip, label in the deep blue.
struct StatCard: View {
    var number: Int
    var label: String

    var body: some View {
        VStack(spacing: ElekSpacing.xs) {
            Text("\(number)")
                .font(.elekHeadline)
                .foregroundColor(ElekColor.ink)
                .lineLimit(1)
            Text(label.uppercased())
                .font(.elekMonoSmall)
                .tracking(1.2)
                .foregroundColor(ElekColor.inkFaint)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, ElekSpacing.md)
        .padding(.horizontal, ElekSpacing.sm)
        .background(
            RoundedRectangle(cornerRadius: ElekRadius.button)
                .fill(ElekColor.surfaceMuted)
        )
        .overlay(
            RoundedRectangle(cornerRadius: ElekRadius.button)
                .stroke(ElekColor.hairline, lineWidth: 1)
        )
    }
}
