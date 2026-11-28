import SwiftUI

struct ChatScreen: View {
    @StateObject private var viewModel = ChatViewModel()
    @EnvironmentObject var userStore: UserStore
    @EnvironmentObject var navigationState: NavigationState

    var body: some View {
        NavigationView {
            VStack(spacing: 0) {
                // Header
                VStack(alignment: .leading, spacing: 8) {
                    Text(LocalizedStrings.Chat.chatsTitle)
                        .font(.system(size: 28, weight: .bold))
                        .foregroundColor(.primary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 16)
                .padding(.vertical, 16)

                // Chat List
                if viewModel.chats.isEmpty && !viewModel.isLoading {
                    VStack(spacing: 12) {
                        Image(systemName: "message.circle")
                            .font(.system(size: 48))
                            .foregroundColor(.gray)
                        Text("No conversations yet")
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundColor(.primary)
                        Text("Start a conversation with someone")
                            .font(.system(size: 14))
                            .foregroundColor(.secondary)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .center)
                } else {
                    ScrollView {
                        VStack(spacing: 12) {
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
                                    Spacer()
                                }
                                .padding(.vertical, 20)
                            }
                        }
                        .padding(.horizontal, 16)
                        .padding(.vertical, 12)
                    }
                }
            }
            .background(Color(.systemBackground))
            .onAppear {
                viewModel.fetchChats()
            }
        }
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
              let updatedAt = Formatter.iso8601.date(from: chat.updatedAt) else {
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
            HStack(spacing: 12) {
                // Profile Image
                ProfileImageView(
                    imageUrl: participant?.profileImage,
                    size: 48,
                    useThumbnail: true
                )

                // Content
                VStack(alignment: .leading, spacing: 6) {
                    // Name and Date Row
                    HStack(alignment: .center, spacing: 8) {
                        Text(participant?.name ?? LocalizedStrings.Chat.unknownUser)
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundColor(.primary)
                            .lineLimit(1)

                        Spacer()

                        Text(formatDate(chat.updatedAt))
                            .font(.system(size: 13, weight: .regular))
                            .foregroundColor(.secondary)
                    }

                    // Last Message
                    HStack(spacing: 8) {
                        Text(chat.lastMessageContent ?? "No messages")
                            .font(.system(size: 14, weight: .regular))
                            .foregroundColor(.secondary)
                            .lineLimit(1)

                        Spacer()

                        // Unread Indicator
                        if isUnread {
                            Circle()
                                .fill(
                                    LinearGradient(
                                        gradient: Gradient(colors: [.blue, .cyan]),
                                        startPoint: .topLeading,
                                        endPoint: .bottomTrailing
                                    )
                                )
                                .frame(width: 8, height: 8)
                        }
                    }
                }

                Spacer()
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 12)
            .background(
                RoundedRectangle(cornerRadius: 12)
                    .fill(isUnread ? Color.blue.opacity(0.08) : Color(.secondarySystemBackground))
            )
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
                  let index = self.chats.firstIndex(where: { $0.id == chatId }) else {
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
               let currentUserId = notification.userInfo?["currentUserId"] as? String {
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
            case .success(let newChats):
                self.chats = newChats
                self.canLoadMore = newChats.count == 20
            case .failure(let error):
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
            case .success(let newChats):
                self.chats.append(contentsOf: newChats)
                self.canLoadMore = newChats.count == 20
            case .failure(let error):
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
