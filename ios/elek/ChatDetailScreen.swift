import SwiftUI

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
                            ForEach(viewModel.groupedMessages.keys.sorted(by: { $0 > $1 }), id: \.self) { dateKey in
                                Section(header: Text(dateKey).bold().frame(maxWidth: .infinity, alignment: .center).padding().rotationEffect(.degrees(180)).scaleEffect(x: -1, y: 1, anchor: .center)) {
                                    ForEach(viewModel.groupedMessages[dateKey]!.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })) { message in
                                        HStack {
                                            if message.senderId == userStore.user?.id {
                                                Spacer()
                                                VStack(alignment: .trailing, spacing: 4) {
                                                    Text(message.content)
                                                        .padding()
                                                        .background(Color.blue)
                                                        .foregroundColor(.white)
                                                        .cornerRadius(10)
                                                    Text(message.getCreationDate().toHourAndMinute())
                                                        .font(.caption2)
                                                        .foregroundColor(.gray)
                                                }
                                            } else {
                                                VStack(alignment: .leading, spacing: 4) {
                                                    Text(message.content)
                                                        .padding()
                                                        .background(Color(UIColor.systemGray5))
                                                        .cornerRadius(10)
                                                    Text(message.getCreationDate().toHourAndMinute())
                                                        .font(.caption2)
                                                        .foregroundColor(.gray)
                                                }
                                                Spacer()
                                            }
                                        }
                                        .padding(.horizontal)
                                        .rotationEffect(.degrees(180))
                                        .scaleEffect(x: -1, y: 1, anchor: .center)
                                        .id(message.id)
                                        .onAppear {
                                            if !viewModel.messages.isEmpty {
                                                let sortedMessages = viewModel.messages.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
                                                if sortedMessages.count > 3 && message.id == sortedMessages[sortedMessages.count - 3].id {
                                                    print("Near oldest messages - triggering load more")
                                                    viewModel.fetchMoreMessages()
                                                }
                                            }
                                        }
                                    }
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


            HStack {
                TextEditor(text: $messageContent)
                    .frame(minHeight: 30, maxHeight: 100)
                    .padding(4)
                    .background(
                        RoundedRectangle(cornerRadius: 10)
                            .stroke(Color.gray)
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
                    if let participant = viewModel.participant, let user = participant.user {
                        if let imageUrl = user.profileImageUrl, let url = URL(string: imageUrl) {
                            AsyncImage(url: url) { image in
                                image.resizable()
                            } placeholder: {
                                ProgressView()
                            }
                            .frame(width: 30, height: 30)
                            .clipShape(Circle())
                        } else {
                            Image(systemName: "person.circle.fill")
                                .resizable()
                                .frame(width: 30, height: 30)
                                .foregroundColor(.gray)
                        }
                        Text(user.name)
                            .font(.headline)
                    } else {
                        ProgressView()
                    }
                }
            }
        }
    }
}

class ChatDetailViewModel: ObservableObject {
    @Published var messages = [Message]()
    @Published var groupedMessages = [String: [Message]]()
    @Published var isLoading = false
    @Published var canLoadMore = true
    @Published var chat: Chat?
    @Published var participant: Participant?
    private let chatId: String
    private let userStore = UserStore.shared

    init(chatId: String) {
        self.chatId = chatId
    }

    func fetchChatAndMessages() {
        isLoading = true

        let group = DispatchGroup()

        group.enter()
        ApiService.shared.getChat(chatId: chatId) { result in
            switch result {
            case .success(var chat):
                self.chat = chat
                if let participant = chat.participants.first(where: { $0.userId != self.userStore.user?.id }) {
                    self.participant = participant
                    self.fetchParticipantUser(participantId: participant.userId)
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
                    self.groupMessagesByDate()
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
                        self.groupMessagesByDate()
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
        
        ApiService.shared.createMessage(chatId: chatId, content: content) { result in
            switch result {
            case .success(let message):
                self.messages.append(message)
                self.groupMessagesByDate()
            case .failure(let error):
                print("Error creating message: \(error)")
            }
        }
    }
    
    func fetchParticipantUser(participantId: String) {
        ApiService.shared.getUser(userId: participantId) { result in
            switch result {
            case .success(let user):
                if let index = self.chat?.participants.firstIndex(where: { $0.userId == participantId }) {
                    self.chat?.participants[index].user = user
                    self.participant?.user = user
                }
            case .failure(let error):
                print("Error fetching participant user: \(error)")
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

    func groupMessagesByDate() {
        let grouped = Dictionary(grouping: messages) { (message) -> String in
            return message.getCreationDate().timeAgoDisplay()
        }
        groupedMessages = grouped
    }
}
