import SwiftUI

struct ChatScreen: View {
    @StateObject private var viewModel = ChatViewModel()
    @EnvironmentObject var userStore: UserStore
    @EnvironmentObject var navigationState: NavigationState

    var body: some View {
        NavigationView {
            VStack(spacing: 0) {
                ElekScreenHeader(title: LocalizedStrings.Home.chatTab, accent: ElekColor.pink)

                // Chat List
                if viewModel.chats.isEmpty && !viewModel.isLoading {
                    emptyState
                } else {
                    ScrollView {
                        VStack(spacing: ElekSpacing.md) {
                            ForEach(viewModel.chats) { chat in
                                ChatListItemView(
                                    chat: chat,
                                    isUnread: isUnread(chat: chat),
                                    currentUserId: userStore.user?.id
                                ) {
                                    navigationState.navigationPath.append(chat.id)
                                }
                                .onAppear {
                                    viewModel.loadMoreContentIfNeeded(currentItem: chat)
                                }
                            }

                            if viewModel.isLoading {
                                HStack {
                                    Spacer()
                                    ProgressView()
                                        .tint(ElekColor.pinkDeep)
                                    Spacer()
                                }
                                .padding(.vertical, ElekSpacing.lg)
                            }
                        }
                        .padding(.horizontal, ElekSpacing.lg)
                        .padding(.vertical, ElekSpacing.md)
                    }
                }
            }
            .elekCanvas()
            // Tab root: the oversized ElekScreenHeader is the only title.
            .navigationBarHidden(true)
            .onAppear {
                viewModel.fetchChats()
            }
        }
    }

    /// Empty chat list: faint bubble on the canvas, no card.
    private var emptyState: some View {
        VStack(spacing: ElekSpacing.md) {
            Image(systemName: "message.circle")
                .resizable()
                .scaledToFit()
                .frame(width: 90, height: 90)
                .foregroundColor(ElekColor.inkFaint)
            Text(LocalizedStrings.Common.noItemsYet)
                .font(.elekHeadline)
                .foregroundColor(ElekColor.inkSoft)
                .multilineTextAlignment(.center)
        }
        .padding(.horizontal, ElekSpacing.xl)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .center)
    }

    private func isUnread(chat: Chat) -> Bool {
        guard let currentUserParticipant = chat.participants.first(where: { $0.userId == userStore.user?.id }) else {
            return false
        }
        // If lastViewedAt does not exist, treat as unread
        guard let lastViewedAtString = currentUserParticipant.lastViewedAt, !lastViewedAtString.isEmpty else {
            return true
        }
        guard let lastViewedAt = Formatter.iso8601.date(from: lastViewedAtString),
              let updatedAt = Formatter.iso8601.date(from: chat.updatedAt)
        else {
            // If lastViewedAt is invalid, treat as unread
            return true
        }
        return lastViewedAt < updatedAt
    }

    private func formatDate(_ dateString: String) -> String {
        guard let date = Formatter.iso8601.date(from: dateString) else { return "" }
        let calendar = Calendar.current
        let isToday = calendar.isDateInToday(date)
        let isYesterday = calendar.isDateInYesterday(date)

        if isToday {
            let formatter = DateFormatter()
            formatter.timeStyle = .short
            formatter.dateStyle = .none
            return formatter.string(from: date)
        } else if isYesterday {
            return "Yesterday"
        } else {
            let formatter = DateFormatter()
            formatter.dateStyle = .short
            formatter.timeStyle = .none
            return formatter.string(from: date)
        }
    }
}

// MARK: - Chat List Item View

struct ChatListItemView: View {
    let chat: Chat
    let isUnread: Bool
    let currentUserId: String?
    let action: () -> Void

    var participant: Participant? {
        chat.participants.first(where: { $0.userId != currentUserId })
    }

    var body: some View {
        Button(action: action) {
            RaisedBox(boxColor: isUnread ? ElekColor.pinkMist : ElekColor.surface) {
                HStack(spacing: ElekSpacing.md) {
                    // Profile Image
                    ProfileImageView(
                        imageUrl: participant?.profileImage,
                        size: 48,
                        useThumbnail: true,
                        ring: isUnread
                    )

                    // Content
                    VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                        // Name and Date Row
                        HStack(alignment: .center, spacing: ElekSpacing.sm) {
                            Text(participant?.name ?? LocalizedStrings.Chat.unknownUser)
                                .font(.elekRowTitle)
                                .foregroundColor(ElekColor.ink)
                                .lineLimit(1)

                            Spacer()

                            Text(formatDate(chat.updatedAt))
                                .font(.elekBodySmall)
                                .foregroundColor(ElekColor.inkFaint)
                        }

                        // Last Message
                        HStack(spacing: ElekSpacing.sm) {
                            Text(chat.lastMessageContent ?? LocalizedStrings.ChatDetail.noMessagesYet)
                                .font(.elekBody)
                                .foregroundColor(isUnread ? ElekColor.inkSoft : ElekColor.inkFaint)
                                .lineLimit(1)

                            Spacer()

                            // Unread Indicator
                            if isUnread {
                                Circle()
                                    .fill(ElekColor.pinkDeep)
                                    .frame(width: 8, height: 8)
                            }
                        }
                    }
                }
                .padding(ElekSpacing.lg)
            }
        }
        .buttonStyle(PlainButtonStyle())
    }

    private func formatDate(_ dateString: String) -> String {
        guard let date = Formatter.iso8601.date(from: dateString) else { return "" }
        let calendar = Calendar.current
        let isToday = calendar.isDateInToday(date)
        let isYesterday = calendar.isDateInYesterday(date)

        if isToday {
            let formatter = DateFormatter()
            formatter.timeStyle = .short
            formatter.dateStyle = .none
            return formatter.string(from: date)
        } else if isYesterday {
            return "Yesterday"
        } else {
            let formatter = DateFormatter()
            formatter.dateStyle = .short
            formatter.timeStyle = .none
            return formatter.string(from: date)
        }
    }
}

class ChatViewModel: ObservableObject {
    @Published var chats = [Chat]()
    @Published var isLoading = false
    private var canLoadMore = true
    private var notificationObserver: NSObjectProtocol?

    init() {
        setupNotificationObserver()
    }

    deinit {
        if let observer = notificationObserver {
            NotificationCenter.default.removeObserver(observer)
        }
    }

    private func setupNotificationObserver() {
        notificationObserver = NotificationCenter.default.addObserver(
            forName: .updateChatList,
            object: nil,
            queue: .main
        ) { [weak self] notification in
            guard let self = self,
                  let chatId = notification.userInfo?["chatId"] as? String,
                  let index = self.chats.firstIndex(where: { $0.id == chatId })
            else {
                return
            }

            var updatedChat = self.chats[index]

            // Update lastMessageContent if provided
            if let messageContent = notification.userInfo?["messageContent"] as? String {
                updatedChat = Chat(
                    id: updatedChat.id,
                    participants: updatedChat.participants,
                    createdAt: updatedChat.createdAt,
                    updatedAt: notification.userInfo?["updatedAt"] as? String ?? updatedChat.updatedAt,
                    lastMessageId: updatedChat.lastMessageId,
                    lastMessageContent: messageContent
                )
            }

            // Update lastViewedAt if provided (from viewChat call)
            if let lastViewedAt = notification.userInfo?["lastViewedAt"] as? String,
               let currentUserId = notification.userInfo?["currentUserId"] as? String
            {
                var updatedParticipants = updatedChat.participants
                if let currentUserIndex = updatedParticipants.firstIndex(where: { $0.userId == currentUserId }) {
                    updatedParticipants[currentUserIndex].lastViewedAt = lastViewedAt
                    updatedChat = Chat(
                        id: updatedChat.id,
                        participants: updatedParticipants,
                        createdAt: updatedChat.createdAt,
                        updatedAt: lastViewedAt, // Set updatedAt to the same as lastViewedAt so chat is marked as read
                        lastMessageId: updatedChat.lastMessageId,
                        lastMessageContent: updatedChat.lastMessageContent
                    )
                }
            }

            // Move chat to top of the list
            self.chats.remove(at: index)
            self.chats.insert(updatedChat, at: 0)
        }
    }

    func fetchChats() {
        guard !isLoading, canLoadMore else { return }
        isLoading = true

        ApiService.shared.getChats(before: nil) { result in
            self.isLoading = false
            switch result {
            case let .success(newChats):
                self.chats = newChats
                self.canLoadMore = newChats.count == 20
            case let .failure(error):
                print("Error fetching chats: \(error)")
            }
        }
    }

    func loadMoreContentIfNeeded(currentItem item: Chat?) {
        guard let item = item else {
            fetchMoreChats()
            return
        }

        let thresholdIndex = chats.index(chats.endIndex, offsetBy: -5)
        if chats.firstIndex(where: { $0.id == item.id }) == thresholdIndex {
            fetchMoreChats()
        }
    }

    private func fetchMoreChats() {
        guard !isLoading, canLoadMore else { return }
        isLoading = true

        ApiService.shared.getChats(before: chats.last?.createdAt) { result in
            self.isLoading = false
            switch result {
            case let .success(newChats):
                self.chats.append(contentsOf: newChats)
                self.canLoadMore = newChats.count == 20
            case let .failure(error):
                print("Error fetching chats: \(error)")
            }
        }
    }
}

extension Formatter {
    static let iso8601: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()
}
