import SwiftUI

struct MessageBubbleView: View {
    let message: Message
    let isCurrentUser: Bool
    @ObservedObject var viewModel: ChatDetailViewModel
    @EnvironmentObject var userStore: UserStore

    private var repliedMessageSenderName: String? {
        guard let repliedMessage = message.replyToMessage else { return nil }
        if repliedMessage.senderId == userStore.user?.id {
            return "You"
        } else {
            return viewModel.participant?.name
        }
    }
    
    // Intelligent line limit based on content length and readability
    private func intelligentLineLimit(for content: String) -> Int {
        let contentLength = content.count
        let screenWidth = UIScreen.main.bounds.width
        
        // For very short messages, allow single line
        if contentLength <= 30 {
            return 1
        }
        // For medium messages, use 2 lines for good context
        else if contentLength <= 80 {
            return 2
        }
        // For longer messages, use more lines on larger screens
        else {
            if screenWidth >= 768 { // iPad and larger
                return 3
            } else if screenWidth >= 414 { // Large phones
                return 2
            } else { // Small phones
                return 2
            }
        }
    }

    var body: some View {
        VStack(alignment: isCurrentUser ? .trailing : .leading, spacing: 6) {
            if let repliedMessage = message.replyToMessage, let senderName = repliedMessageSenderName {
                VStack(alignment: .leading, spacing: 3) {
                    // Enhanced sender name with better visual hierarchy
                    Text(senderName)
                        .font(.caption2.weight(.semibold))
                        .foregroundColor(isCurrentUser ? Color.white.opacity(0.9) : Color.blue.opacity(0.8))
                        .textCase(.uppercase)
                        .tracking(0.5)
                    
                    
                    // Enhanced replied message content with intelligent truncation
                    Text(repliedMessage.content)
                        .font(.caption)
                        .fontWeight(.regular)
                        .foregroundColor(isCurrentUser ? Color.black.opacity(0.75) : Color.primary.opacity(0.7))
                        .lineLimit(intelligentLineLimit(for: repliedMessage.content))
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(EdgeInsets(top: 6, leading: 10, bottom: 6, trailing: 10))

                .frame(maxWidth: 240, alignment: .leading)
            }

            Text(message.content)
                .font(.body)
                .fontWeight(.regular)
                .padding(EdgeInsets(top: 10, leading: 12, bottom: 10, trailing: 12))
                .foregroundColor(isCurrentUser ? .white : .primary)

            // Text(message.getCreationDate().toHourAndMinute())
            //     .font(.caption2.weight(.medium))
            //     .foregroundColor(.secondary)
            //     .opacity(0.8)
        }
        // .background(isCurrentUser ? Color.blue : Color(UIColor.systemGray5))
                        .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(isCurrentUser ? Color.white.opacity(0.15) : Color.gray.opacity(0.08))
                        .overlay(
                            RoundedRectangle(cornerRadius: 6)
                                .stroke(isCurrentUser ? Color.white.opacity(0.2) : Color.gray.opacity(0.15), lineWidth: 0.5)
                        )
                )
                .cornerRadius(12)


    }
}

struct ReplyPreviewView: View {
    let message: Message
    let onCancel: () -> Void
    @ObservedObject var viewModel: ChatDetailViewModel
    @EnvironmentObject var userStore: UserStore

    private var senderName: String {
        if message.senderId == userStore.user?.id {
            return "You"
        } else {
            return viewModel.participant?.name ?? "User"
        }
    }

    var body: some View {
        GeometryReader { geometry in
            HStack(alignment: .center, spacing: 8) {
                Rectangle()
                    .fill(Color.blue)
                    .frame(width: 4)

                VStack(alignment: .leading, spacing: 2) {
                    Text("Replying to \(senderName)")
                        .font(responsiveHeaderFont(for: geometry.size))
                        .foregroundColor(.blue)
                        .lineLimit(1)
                    
                    Text(intelligentlyTruncatedContent(message.content, for: geometry.size))
                        .font(responsiveContentFont(for: geometry.size))
                        .foregroundColor(.secondary)
                        .lineLimit(responsiveLineLimit(for: geometry.size))
                        .multilineTextAlignment(.leading)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                Button(action: onCancel) {
                    Image(systemName: "xmark")
                        .font(.system(size: responsiveIconSize(for: geometry.size)))
                        .foregroundColor(.secondary)
                        .frame(width: 44, height: 44) // Ensure minimum touch target
                        .contentShape(Rectangle()) // Expand touch area
                }
                .buttonStyle(PlainButtonStyle())
            }
            .padding(.horizontal, responsiveHorizontalPadding(for: geometry.size))
            .padding(.vertical, responsiveVerticalPadding(for: geometry.size))
        }
        .frame(maxHeight: responsiveMaxHeight())
        // .fixedSize(horizontal: false, vertical: true)
        .background(Color(UIColor.systemGray6))
        .cornerRadius(8)
        .transition(.move(edge: .bottom).combined(with: .opacity))
        .padding(.horizontal)
    }
    
    // MARK: - Responsive Layout Helpers
    
    private func responsiveMaxHeight() -> CGFloat {
        // Use screen bounds to determine appropriate max height
        let screenHeight = UIScreen.main.bounds.height
        
        // Adjust max height based on screen size
        if screenHeight <= 568 { // iPhone SE and smaller
            return screenHeight * 0.18 // 18% for very small screens
        } else if screenHeight <= 667 { // iPhone 8 and similar
            return screenHeight * 0.16 // 16% for small screens
        } else if screenHeight <= 844 { // iPhone 14 and similar
            return screenHeight * 0.15 // 15% for standard screens
        } else { // iPad and larger screens
            return screenHeight * 0.12 // 12% for large screens
        }
    }
    
    private func responsiveHeaderFont(for size: CGSize) -> Font {
        if size.width <= 375 { // Small screens
            return .caption2.bold()
        } else if size.width <= 414 { // Medium screens
            return .caption.bold()
        } else { // Large screens
            return .footnote.bold()
        }
    }
    
    private func responsiveContentFont(for size: CGSize) -> Font {
        if size.width <= 375 { // Small screens
            return .caption2
        } else if size.width <= 414 { // Medium screens
            return .caption
        } else { // Large screens
            return .footnote
        }
    }
    
    private func responsiveLineLimit(for size: CGSize) -> Int {
        // Ensure minimum 2 lines for meaningful context as per requirement 2.2
        // Allow more lines on larger screens if height permits
        if size.width >= 768 { // iPad and larger
            return 3
        } else if size.width >= 414 { // Medium screens (iPhone 14 Plus, etc.)
            return 2
        } else { // Small screens
            return 2 // Minimum 2 lines even on small screens for meaningful context
        }
    }
    
    private func responsiveIconSize(for size: CGSize) -> CGFloat {
        if size.width <= 375 { // Small screens
            return 14
        } else if size.width <= 414 { // Medium screens
            return 16
        } else { // Large screens
            return 18
        }
    }
    
    private func responsiveHorizontalPadding(for size: CGSize) -> CGFloat {
        if size.width <= 375 { // Small screens
            return 10
        } else if size.width <= 414 { // Medium screens
            return 12
        } else { // Large screens
            return 16
        }
    }
    
    private func responsiveVerticalPadding(for size: CGSize) -> CGFloat {
        if size.width <= 375 { // Small screens
            return 6
        } else { // Medium and large screens
            return 8
        }
    }
    
    // Intelligently truncate content while preserving meaningful context
    private func intelligentlyTruncatedContent(_ content: String, for size: CGSize) -> String {
        let lineLimit = responsiveLineLimit(for: size)
        let estimatedCharsPerLine = Int(size.width / 8) // Rough estimate based on font size
        let maxChars = estimatedCharsPerLine * lineLimit
        
        // If content fits within limits, return as-is
        if content.count <= maxChars {
            return content
        }
        
        // Find a good truncation point that preserves word boundaries
        let truncationPoint = min(maxChars - 3, content.count) // Leave space for "..."
        let truncatedContent = String(content.prefix(truncationPoint))
        
        // Try to truncate at word boundary for better readability
        if let lastSpaceIndex = truncatedContent.lastIndex(of: " ") {
            let wordBoundaryTruncation = String(truncatedContent[..<lastSpaceIndex])
            // Only use word boundary if it doesn't remove too much content
            if wordBoundaryTruncation.count >= maxChars * 2 / 3 {
                return wordBoundaryTruncation + "..."
            }
        }
        
        // Fallback to character-based truncation
        return truncatedContent + "..."
    }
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
        VStack {
            GeometryReader { geometry in
                ScrollView {
                    if viewModel.isLoading && viewModel.messages.isEmpty {
                        ProgressView()
                            .padding()
                            .rotationEffect(.degrees(180))
                            .scaleEffect(x: -1, y: 1, anchor: .center)
                    }
                    
                    LazyVStack {
                        if viewModel.messages.isEmpty {
                            if viewModel.isLoading {
                                ProgressView()
                                    .padding()
                            } else {
                                Text(LocalizedStrings.ChatDetail.noMessagesYet)
                                    .foregroundColor(.gray)
                                    .padding()
                                    .rotationEffect(.degrees(180))
                                    .scaleEffect(x: -1, y: 1, anchor: .center)
                            }
                        } else {
                            ForEach(viewModel.sortedMessages.indices, id: \.self) { index in
                                let message = viewModel.sortedMessages[index]

                                HStack {
                                    if message.senderId == userStore.user?.id {
                                        Spacer()
                                        MessageBubbleView(message: message, isCurrentUser: true, viewModel: viewModel)
                                    } else {
                                        MessageBubbleView(message: message, isCurrentUser: false, viewModel: viewModel)
                                        Spacer()
                                    }
                                }
                                .padding(.horizontal)
                                .rotationEffect(.degrees(180))
                                .scaleEffect(x: -1, y: 1, anchor: .center)
                                .id(message.id)
                                .contextMenu {
                                    Button {
                                        viewModel.selectMessageToReply(message)
                                    } label: {
                                        Label("Reply", systemImage: "arrowshape.turn.up.left")
                                    }
                                }
                                .onAppear {
                                    if !viewModel.messages.isEmpty {
                                        let sortedMessages = viewModel.messages.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
                                        if sortedMessages.count > 3 && message.id == sortedMessages[sortedMessages.count - 3].id {
                                            print("Near oldest messages - triggering load more")
                                            viewModel.fetchMoreMessages()
                                        }
                                    }
                                }
                                if shouldShowDateHeader(for: index) {
                                    HeaderView(text: message.getCreationDate().timeAgoDisplay())
                                }
                            }
                        }
                    }
                    .background(GeometryReader {
                        Color.clear.preference(key: ScrollOffsetPreferenceKey.self, value: $0.frame(in: .named("scroll")).minY)
                    })
                    .padding(.bottom, 20) // Add padding to help with scroll detection
                    
                    if viewModel.isLoading {
                        ProgressView()
                            .padding()
                            .rotationEffect(.degrees(180))
                            .scaleEffect(x: -1, y: 1, anchor: .center)
                    }
                }
                .coordinateSpace(name: "scroll")
                .onPreferenceChange(ScrollOffsetPreferenceKey.self) { value in
                    // Only trigger load on significant scroll up (to older messages)
                    if value > 100 && !viewModel.isLoading && viewModel.canLoadMore {
                        print("Scroll trigger: value=\(value), loading more messages")
                        viewModel.fetchMoreMessages()
                    }
                }
            }
            .onAppear {
                viewModel.fetchChatAndMessages()
            }
            .onReceive(NotificationCenter.default.publisher(for: .refreshChatMessages)) { notification in
                if let userInfo = notification.userInfo,
                   let refreshChatId = userInfo["chatId"] as? String,
                   refreshChatId == chatId {
                    print("ChatDetailScreen: Refreshing messages for chat \(chatId)")
                    viewModel.fetchChatAndMessages()
                }
            }
            .rotationEffect(.degrees(180))
            .scaleEffect(x: -1, y: 1, anchor: .center)

            if let replyingToMessage = viewModel.replyingToMessage {
                ReplyPreviewView(message: replyingToMessage, onCancel: {
                    viewModel.cancelReply()
                }, viewModel: viewModel)
            }

            HStack {
                TextField(LocalizedStrings.ChatDetail.enterMessage, text: $messageContent, axis: .vertical)
                                   .lineLimit(5)
                                   .padding(8)
                                   .background(
                                       RoundedRectangle(cornerRadius: 20)
                                           .stroke(Color.gray, lineWidth: 1)
                                   )
                                   .onChange(of: messageContent) {
                                       if messageContent.count > 500 {
                                           messageContent = String(messageContent.prefix(500))
                                       }
                                   }

                Button(action: {
                    viewModel.createMessage(content: messageContent)
                    messageContent = ""
                }) {
                    Image(systemName: "paperplane.fill")
                        .font(.system(size: 24))
                }
                .disabled(messageContent.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
            .padding()
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .principal) {
                HStack {
                    if let participant = viewModel.participant {
                        NavigationLink(destination: ProfileView(userId: participant.id)) {
                            ProfileImageView(imageUrl: participant.profileImage, size: 30, useThumbnail: true)
                            Text(participant.name)
                                .font(.headline)
                        }
                        .buttonStyle(PlainButtonStyle())
                    } else {
                        ProgressView()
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

struct HeaderView: View {
    let text: String
    var isFlipped: Bool = true
    var id: String? = nil

    var body: some View {
        Text(text)
            .font(.caption)
            .bold()
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(
                RoundedRectangle(cornerRadius: 16)
                    .fill(Color(.secondarySystemBackground).opacity(0.8))
            )
            .rotationEffect(.degrees(isFlipped ? 180 : 0))
            .scaleEffect(x: isFlipped ? -1 : 1, y: 1, anchor: .center)
            .frame(maxWidth: .infinity, alignment: .center)
            .id(id)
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
            case .success(let chat):
                self.chat = chat
                if let participant = chat.participants.first(where: { $0.userId != self.userStore.user?.id }) {
                    self.participant = participant
                }
            case .failure(let error):
                print("Error fetching chat: \(error)")
            }
            group.leave()
        }

        group.enter()
        ApiService.shared.getMessages(chatId: chatId, before: nil) { result in
            switch result {
            case .success(let newMessages):
                if newMessages.isEmpty {
                    self.canLoadMore = false
                } else {
                    self.messages = newMessages
                    self.canLoadMore = newMessages.count == 20
                    self.populateReplyToMessages()
                    self.sortMessages()
                }
            case .failure(let error):
                print("Error fetching messages: \(error)")
                break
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
              let chat = self.chat,
              let participant = chat.participants.first(where: { $0.userId == currentUser.id }),
              let lastMessage = messages.sorted(by: { $0.getCreationDate() > $1.getCreationDate() }).first else {
            return
        }

        let lastViewedAt = participant.lastViewedAt?.iso8601withFractionalSeconds
        let lastMessageCreatedAt = lastMessage.createdAt.iso8601withFractionalSeconds

        if lastViewedAt == nil || (lastMessageCreatedAt != nil && lastViewedAt! < lastMessageCreatedAt!) {
            ApiService.shared.viewChat(chatId: chatId) { result in
                switch result {
                case .success:
                    if let index = self.chat?.participants.firstIndex(where: { $0.userId == currentUser.id }) {
                        self.chat?.participants[index].lastViewedAt = Date().iso8601withFractionalSeconds
                    }
                case .failure(let error):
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
            case .success(let newMessages):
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
            case .failure(_):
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
            case .success(var message):
                if let replyingTo = self.replyingToMessage {
                    message.replyToMessage = RepliedMessage(id: replyingTo.id, chatId: replyingTo.chatId, senderId: replyingTo.senderId, content: replyingTo.content, createdAt: replyingTo.createdAt)
                }
                self.messages.append(message)
                self.sortMessages()
                self.cancelReply()
            case .failure(let error):
                print("Error creating message: \(error)")
            }
        }
    }
    
    // Helper to remove duplicate messages
    private func removeDuplicateMessages() {
        let messageSet = Set(messages)
        if messageSet.count < messages.count {
            messages = Array(messageSet)
        }
    }

    func sortMessages() {
        sortedMessages = messages.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
    }
    
    // Helper function to populate replyToMessage data for messages that have replyTo but missing replyToMessage
    private func populateReplyToMessages() {
        let messageDict = Dictionary(uniqueKeysWithValues: messages.map { ($0.id, $0) })
        
        for i in 0..<messages.count {
            if let replyToId = messages[i].replyTo, messages[i].replyToMessage == nil {
                if let referencedMessage = messageDict[replyToId] {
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
}


