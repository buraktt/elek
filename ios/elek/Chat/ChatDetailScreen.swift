import SwiftUI

struct MessageBubbleView: View {
    let message: Message
    let isCurrentUser: Bool
    @ObservedObject var viewModel: ChatDetailViewModel
    @EnvironmentObject var userStore: UserStore

    private var repliedMessageSenderName: String? {
        guard let repliedMessage = message.replyToMessage else { return nil }
        if repliedMessage.senderId == userStore.user?.id {
            return LocalizedStrings.ChatDetail.you
        } else {
            return viewModel.participant?.name
        }
    }

    /// Intelligent line limit based on content length and readability (hardcoded)
    private func intelligentLineLimit(for content: String) -> Int {
        let contentLength = content.count

        // For very short messages, allow single line
        if contentLength <= 30 {
            return 1
        }
        // For medium messages, use 2 lines for good context
        else if contentLength <= 80 {
            return 2
        }
        // For longer messages, allow up to 3 lines
        else {
            return 3
        }
    }

    var body: some View {
        VStack(alignment: isCurrentUser ? .trailing : .leading, spacing: ElekSpacing.xs) {
            if let repliedMessage = message.replyToMessage, let senderName = repliedMessageSenderName {
                VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                    // Enhanced sender name with better visual hierarchy
                    Text(senderName)
                        .font(.elekCaption.weight(.semibold))
                        .foregroundColor(ElekColor.inkSoft)
                        .textCase(.uppercase)
                        .tracking(0.5)

                    // Enhanced replied message content with intelligent truncation
                    Text(repliedMessage.content)
                        .font(.elekCaption)
                        .fontWeight(.regular)
                        .foregroundColor(ElekColor.inkSoft)
                        .lineLimit(3)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(ElekSpacing.sm)
                .frame(maxWidth: 240, alignment: .leading)
                .background(
                    RoundedRectangle(cornerRadius: ElekSpacing.md)
                        .fill(ElekColor.surface.opacity(0.65))
                )
            }

            Text(message.content)
                .font(.elekBody)
                .fontWeight(.regular)
                .padding(.horizontal, ElekSpacing.md)
                .padding(.vertical, ElekSpacing.sm)
                .foregroundColor(ElekColor.ink)

            // Text(message.getCreationDate().toHourAndMinute())
            //     .font(.caption2.weight(.medium))
            //     .foregroundColor(.secondary)
            //     .opacity(0.8)
        }
        .background(
            RoundedRectangle(cornerRadius: ElekRadius.card)
                .fill(isCurrentUser ? ElekColor.pink : ElekColor.blueSoft)
                .overlay(
                    RoundedRectangle(cornerRadius: ElekRadius.card)
                        .stroke(ElekColor.hairline, lineWidth: 1)
                )
        )
    }
}

struct ReplyPreviewView: View {
    let message: Message
    let onCancel: () -> Void
    @ObservedObject var viewModel: ChatDetailViewModel
    @EnvironmentObject var userStore: UserStore

    private var senderName: String {
        if message.senderId == userStore.user?.id {
            return LocalizedStrings.ChatDetail.you
        } else {
            return viewModel.participant?.name ?? LocalizedStrings.ChatDetail.user
        }
    }

    var body: some View {
        // Using hardcoded values inline (no screen-size calculations)

        ZStack(alignment: .topTrailing) {
            HStack(alignment: .center, spacing: ElekSpacing.sm) {
                RoundedRectangle(cornerRadius: 2)
                    .fill(ElekColor.pinkDeep)
                    .frame(width: 4)

                VStack(alignment: .leading, spacing: 2) {
                    // Only show the sender name (localized)
                    Text(senderName)
                        .font(.elekCaption.weight(.semibold))
                        .foregroundColor(ElekColor.pinkDeep)
                        .lineLimit(1)

                    Text(message.content)
                        .font(.elekCaption)
                        .foregroundColor(ElekColor.inkSoft)
                        .lineLimit(3)
                        .multilineTextAlignment(.leading)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }

            // Compact circular close button overlayed at top-right
            Button(action: onCancel) {
                Image(systemName: "xmark")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(ElekColor.inkSoft)
                    .frame(width: 14, height: 14)
                    .padding(ElekSpacing.xs)
                    .background(Circle().fill(ElekColor.surfaceMuted))
                    .overlay(Circle().stroke(ElekColor.hairline, lineWidth: 1))
                    .contentShape(Circle())
            }
            .buttonStyle(PlainButtonStyle())
            .accessibilityLabel(LocalizedStrings.ChatDetail.close)
            .padding(.top, ElekSpacing.xs)
            .padding(.trailing, ElekSpacing.md)
        }
        .padding(.horizontal, ElekSpacing.md)
        .padding(.vertical, ElekSpacing.sm)
        .fixedSize(horizontal: false, vertical: true)
        .background(ElekColor.surface)
        .cornerRadius(ElekRadius.card)
        .overlay(
            RoundedRectangle(cornerRadius: ElekRadius.card)
                .stroke(ElekColor.hairline, lineWidth: 1)
        )
        .transition(.move(edge: .bottom).combined(with: .opacity))
        .padding(.horizontal, ElekSpacing.lg)
        .padding(.bottom, ElekSpacing.sm)
    }

    // Reply preview uses the raw message content and relies on SwiftUI's lineLimit(3) for truncation.
}

struct ChatDetailScreen: View {
    let chatId: String
    @StateObject private var viewModel: ChatDetailViewModel
    @EnvironmentObject var userStore: UserStore
    @EnvironmentObject var navigationState: NavigationState
    @State private var messageContent = ""

    init(chatId: String) {
        self.chatId = chatId
        _viewModel = StateObject(wrappedValue: ChatDetailViewModel(chatId: chatId))
    }

    var body: some View {
        VStack(spacing: 0) {
            // Use the shared BubbleListView for rendering the inverted bubble list.
            // Bind directly to the view model messages and loading state. BubbleListView
            // handles inversion and load-more detection internally.
            BubbleListView(items: $viewModel.messages,
                           isLoading: $viewModel.isLoading,
                           canLoadMore: $viewModel.canLoadMore,
                           userStore: userStore,
                           type: "chat",
                           question: nil,
                           bubbleOnly: true,
                           onLoadMore: {
                               viewModel.fetchMoreMessages()
                           },
                           shouldShowHighlight: { index, items in
                               guard index < items.count else { return false }
                               let message = items[index]
                               return message.replyToMessage != nil
                           },
                           highlightViewProvider: { index, items in
                               guard index < items.count else { return nil }
                               let message = items[index]
                               if let replied = message.replyToMessage {
                                   // Determine sender name for the reply preview
                                   let senderName: String
                                   if replied.senderId == userStore.user?.id {
                                       senderName = LocalizedStrings.ChatDetail.you
                                   } else {
                                       senderName = viewModel.participant?.name ?? LocalizedStrings.ChatDetail.user
                                   }

                                   return AnyView(
                                       VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                                           Text(senderName)
                                               .font(.elekCaption.weight(.semibold))
                                               .foregroundColor(ElekColor.inkSoft)
                                           //    .textCase(.uppercase)

                                           Text(replied.content)
                                               .font(.elekCaption)
                                               .foregroundColor(ElekColor.inkSoft)
                                               .lineLimit(2)
                                               .multilineTextAlignment(.leading)
                                               .fixedSize(horizontal: false, vertical: true)
                                       }
                                       .fixedSize(horizontal: false, vertical: true)
                                       .fixedSize(horizontal: false, vertical: true)
                                       .padding(ElekSpacing.sm)
                                       .background(
                                           RoundedRectangle(cornerRadius: ElekSpacing.md)
                                               .fill(ElekColor.surface.opacity(0.65))
                                       )
                                   )
                               }
                               return nil
                           },
                           onReply: { item in
                               let message = item
                               viewModel.selectMessageToReply(message)
                           })
                           .frame(maxHeight: .infinity)
                           .ignoresSafeArea(.keyboard, edges: .bottom)
                           .onAppear {
                               viewModel.fetchChatAndMessages()
                           }
                           .onReceive(NotificationCenter.default.publisher(for: .refreshChatMessages)) { notification in
                               if let userInfo = notification.userInfo,
                                  let refreshChatId = userInfo["chatId"] as? String,
                                  refreshChatId == chatId
                               {
                                   print("ChatDetailScreen: Refreshing messages for chat \(chatId)")
                                   viewModel.fetchChatAndMessages()
                               }
                           }

            if let replyingToMessage = viewModel.replyingToMessage {
                ReplyPreviewView(message: replyingToMessage, onCancel: {
                    viewModel.cancelReply()
                }, viewModel: viewModel)
            }

            InputBarView(
                placeholder: LocalizedStrings.ChatDetail.enterMessage,
                text: $messageContent,
                maxLength: 500,
                lineLimit: 5,
                filled: true,
                strokeColor: ElekColor.hairline,
                onSend: {
                    viewModel.createMessage(content: messageContent)
                    messageContent = ""
                }
            )
        }
        .elekCanvas()
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .principal) {
                HStack {
                    if let participant = viewModel.participant {
                        NavigationLink(destination: ProfileView(userId: participant.id)) {
                            HStack(spacing: ElekSpacing.sm) {
                                ProfileImageView(imageUrl: participant.profileImage, size: 30, useThumbnail: true, ring: true)
                                Text(participant.name)
                                    .font(.elekHeadline)
                                    .foregroundColor(ElekColor.ink)
                                    .lineLimit(1)
                            }
                        }
                        .buttonStyle(PlainButtonStyle())
                    } else {
                        ProgressView()
                            .tint(ElekColor.pinkDeep)
                    }
                }
            }
        }
        .onAppear {
            // Set current chat ID when entering this screen
            navigationState.currentChatId = chatId
        }
        .onDisappear {
            // Clear current chat ID when leaving this screen
            navigationState.currentChatId = nil
        }
    }

    private func shouldShowDateHeader(for index: Int) -> Bool {
        let sortedMessages = viewModel.sortedMessages
        guard index < sortedMessages.count else { return false }

        let currentMessage = sortedMessages[index]

        // For the last message in the array (which is the first one displayed), always show the header.
        if index == sortedMessages.count - 1 {
            return true
        }

        // For any other message, compare its date with the date of the "previous" message in the displayed list.
        // Since the list is inverted, the "previous" message in the display is the "next" message in the array.
        let previousMessageInDisplay = sortedMessages[index + 1]

        return !Calendar.current.isDate(currentMessage.getCreationDate(), inSameDayAs: previousMessageInDisplay.getCreationDate())
    }
}

class ChatDetailViewModel: ObservableObject {
    @Published var messages = [Message]()
    @Published var sortedMessages = [Message]()
    @Published var isLoading = false
    @Published var canLoadMore = true
    @Published var chat: Chat?
    @Published var participant: Participant?
    @Published var replyingToMessage: Message?
    private let chatId: String
    private let userStore = UserStore.shared

    init(chatId: String) {
        self.chatId = chatId
    }

    func selectMessageToReply(_ message: Message) {
        replyingToMessage = message
    }

    func cancelReply() {
        replyingToMessage = nil
    }

    func fetchChatAndMessages() {
        isLoading = true

        let group = DispatchGroup()

        group.enter()
        ApiService.shared.getChat(chatId: chatId) { result in
            switch result {
            case let .success(chat):
                self.chat = chat
                if let participant = chat.participants.first(where: { $0.userId != self.userStore.user?.id }) {
                    self.participant = participant
                }
            case let .failure(error):
                print("Error fetching chat: \(error)")
            }
            group.leave()
        }

        group.enter()
        ApiService.shared.getMessages(chatId: chatId, before: nil) { result in
            switch result {
            case let .success(newMessages):
                if newMessages.isEmpty {
                    self.canLoadMore = false
                } else {
                    self.messages = newMessages
                    self.canLoadMore = newMessages.count == 20
                    self.populateReplyToMessages()
                    self.sortMessages()
                }
            case let .failure(error):
                print("Error fetching messages: \(error)")
            }
            group.leave()
        }

        group.notify(queue: .main) {
            self.isLoading = false
            self.markAsViewedIfNeeded()
        }
    }

    private func markAsViewedIfNeeded() {
        guard let currentUser = userStore.user,
              let chat = chat,
              let participant = chat.participants.first(where: { $0.userId == currentUser.id }),
              let lastMessage = messages.sorted(by: { $0.getCreationDate() > $1.getCreationDate() }).first
        else {
            return
        }

        let lastViewedAt = participant.lastViewedAt?.iso8601withFractionalSeconds
        let lastMessageCreatedAt = lastMessage.createdAt.iso8601withFractionalSeconds

        if lastViewedAt == nil || (lastMessageCreatedAt != nil && lastViewedAt! < lastMessageCreatedAt!) {
            ApiService.shared.viewChat(chatId: chatId) { result in
                switch result {
                case .success:
                    let newLastViewedAt = Date().iso8601withFractionalSeconds
                    if let index = self.chat?.participants.firstIndex(where: { $0.userId == currentUser.id }) {
                        self.chat?.participants[index].lastViewedAt = newLastViewedAt
                    }
                    // Notify ChatScreen to update the lastViewedAt timestamp
                    NotificationCenter.default.post(
                        name: .updateChatList,
                        object: nil,
                        userInfo: [
                            "chatId": self.chatId,
                            "lastViewedAt": newLastViewedAt,
                            "currentUserId": currentUser.id,
                        ]
                    )
                case let .failure(error):
                    print("Error marking chat as viewed: \(error)")
                }
            }
        }
    }

    func loadMoreContentIfNeeded(currentItem item: Message?) {
        guard let item = item else {
            fetchMoreMessages()
            return
        }

        let sortedMessages = messages.sorted(by: { $0.createdAt < $1.createdAt })
        let thresholdIndex = sortedMessages.index(sortedMessages.startIndex, offsetBy: 5)
        if sortedMessages.firstIndex(where: { $0.id == item.id }) == thresholdIndex {
            fetchMoreMessages()
        }
    }

    func fetchMoreMessages() {
        guard !isLoading, canLoadMore else {
            return
        }

        isLoading = true

        // Remove unused variable warning
        _ = Set(messages.map { $0.id })

        let oldestMessageId = messages
            .sorted(by: { $0.getCreationDate() < $1.getCreationDate() })
            .first?.id

        ApiService.shared.getMessages(chatId: chatId, before: oldestMessageId) { result in
            self.isLoading = false
            switch result {
            case let .success(newMessages):
                if newMessages.isEmpty {
                    self.canLoadMore = false
                } else {
                    let existingIds = Set(self.messages.map { $0.id })
                    let uniqueNewMessages = newMessages.filter { !existingIds.contains($0.id) }
                    if uniqueNewMessages.isEmpty {
                        self.canLoadMore = false
                    } else {
                        self.messages.append(contentsOf: uniqueNewMessages)
                        self.canLoadMore = newMessages.count == 20
                        self.removeDuplicateMessages()
                        self.populateReplyToMessages()
                        self.sortMessages()
                    }
                }
            case .failure:
                break
            }
        }
    }

    func createMessage(content: String) {
        guard !content.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            return
        }

        let replyToId = replyingToMessage?.id

        ApiService.shared.createMessage(chatId: chatId, content: content, replyTo: replyToId) { result in
            switch result {
            case var .success(message):
                if let replyingTo = self.replyingToMessage {
                    message.replyToMessage = RepliedMessage(
                        id: replyingTo.id,
                        chatId: replyingTo.chatId,
                        senderId: replyingTo.senderId,
                        content: replyingTo.content,
                        createdAt: replyingTo.createdAt
                    )
                }
                self.messages.append(message)
                self.sortMessages()
                self.cancelReply()
            case let .failure(error):
                print("Error creating message: \(error)")
            }
        }
    }

    /// Helper to remove duplicate messages
    private func removeDuplicateMessages() {
        let messageSet = Set(messages)
        if messageSet.count < messages.count {
            messages = Array(messageSet)
        }
    }

    func sortMessages() {
        sortedMessages = messages.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
    }

    /// Helper function to populate replyToMessage data for messages that have replyTo but missing replyToMessage
    private func populateReplyToMessages() {
        let messageDict = Dictionary(uniqueKeysWithValues: messages.map { ($0.id, $0) })

        for i in 0 ..< messages.count {
            if let replyToId = messages[i].replyTo, messages[i].replyToMessage == nil, let referencedMessage = messageDict[replyToId] {
                messages[i].replyToMessage = RepliedMessage(
                    id: referencedMessage.id,
                    chatId: referencedMessage.chatId,
                    senderId: referencedMessage.senderId,
                    content: referencedMessage.content,
                    createdAt: referencedMessage.createdAt
                )
            }
        }
    }
}
