import SwiftUI

struct MessageBubbleView: View {
    let message: Message
    let isCurrentUser: Bool
    @ObservedObject var viewModel: ChatDetailViewModel
    @EnvironmentObject var userStore: UserStore

    private var repliedMessage: Message? {
        viewModel.repliedMessageMap[message.id]
    }

    private var repliedMessageSenderName: String? {
        guard let repliedMessage = repliedMessage else { return nil }
        if repliedMessage.senderId == userStore.user?.id {
            return "You"
        } else {
            return viewModel.participant?.name
        }
    }

    var body: some View {
        VStack(alignment: isCurrentUser ? .trailing : .leading, spacing: 4) {
            if let repliedMessage = repliedMessage, let senderName = repliedMessageSenderName {
                VStack(alignment: .leading, spacing: 2) {
                    Text(senderName)
                        .font(.caption.bold())
                        .foregroundColor(isCurrentUser ? .white : .blue)
                    Text(repliedMessage.content)
                        .font(.caption)
                        .foregroundColor(isCurrentUser ? Color.white.opacity(0.8) : Color.black.opacity(0.8))
                        .lineLimit(3)
                }
                .padding(EdgeInsets(top: 5, leading: 8, bottom: 5, trailing: 8))
                .background(isCurrentUser ? Color.white.opacity(0.2) : Color.black.opacity(0.05))
                .cornerRadius(8)
                .frame(maxWidth: 250, alignment: .leading)
            }

            Text(message.content)
                .padding(8)
                .background(isCurrentUser ? Color.blue : Color(UIColor.systemGray5))
                .foregroundColor(isCurrentUser ? .white : .primary)
                .cornerRadius(8)

            Text(message.getCreationDate().toHourAndMinute())
                .font(.caption2.smallCaps())
                .foregroundColor(.gray)
        }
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
        HStack(alignment: .top) {
            Rectangle()
                .fill(Color.blue)
                .frame(width: 4)

            VStack(alignment: .leading, spacing: 2) {
                Text("Replying to \(senderName)")
                    .font(.subheadline.bold())
                    .foregroundColor(.blue)
                Text(message.content)
                    .font(.subheadline)
                    .foregroundColor(.secondary)
                    .lineLimit(2)
            }

            Spacer()

            Button(action: onCancel) {
                Image(systemName: "xmark")
                    .foregroundColor(.secondary)
            }
        }
        .padding()
        .background(Color(UIColor.systemGray6))
        .cornerRadius(12)
        .transition(.move(edge: .bottom).combined(with: .opacity))
        .padding(.horizontal)
    }
}

struct ChatDetailScreen: View {
    let chatId: String
    @StateObject private var viewModel: ChatDetailViewModel
    @EnvironmentObject var userStore: UserStore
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

    var body: some View {
        Text(text)
            .bold()
            .frame(maxWidth: .infinity, alignment: .center)
            .padding()
            .rotationEffect(.degrees(180))
            .scaleEffect(x: -1, y: 1, anchor: .center)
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
    @Published var repliedMessageMap = [String: Message]()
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
                    self.sortMessages()
                }
            case .failure(_):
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
            case .success(let message):
                if let repliedMessage = self.replyingToMessage {
                    self.repliedMessageMap[message.id] = repliedMessage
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

    private func processMessages() {
        let messageDict = Dictionary(messages.map { ($0.id, $0) }, uniquingKeysWith: { (first, _) in first })
        var newMap = [String: Message]()
        for message in messages {
            if let replyToId = message.replyTo, let repliedMessage = messageDict[replyToId] {
                newMap[message.id] = repliedMessage
            }
        }
        self.repliedMessageMap = newMap
    }

    func sortMessages() {
        processMessages()
        sortedMessages = messages.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
    }
}
