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
                                Text("No messages yet")
                                    .foregroundColor(.gray)
                                    .padding()
                                    .rotationEffect(.degrees(180))
                                    .scaleEffect(x: -1, y: 1, anchor: .center)
                            }
                        } else {
                            ForEach(viewModel.messages.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })) { message in
                            HStack {
                                if message.senderId == userStore.user?.id {
                                    Spacer()
                                    Text(message.content)
                                        .padding()
                                        .background(Color.blue)
                                        .foregroundColor(.white)
                                        .cornerRadius(10)
                                } else {
                                    Text(message.content)
                                        .padding()
                                        .background(Color(UIColor.systemGray5))
                                        .cornerRadius(10)
                                    Spacer()
                                }
                            }
                            .rotationEffect(.degrees(180))
                            .scaleEffect(x: -1, y: 1, anchor: .center)
                            .id(message.id) // Add id for scrolling
                            .onAppear {
                                // Find the message with the oldest date in the current list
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
                viewModel.fetchMessages()
            }
            .rotationEffect(.degrees(180))
            .scaleEffect(x: -1, y: 1, anchor: .center)


            HStack {
                TextField("Enter message", text: $messageContent)
                    .textFieldStyle(RoundedBorderTextFieldStyle())
                Button(action: {
                    viewModel.createMessage(content: messageContent)
                    messageContent = ""
                }) {
                    Text("Send")
                }
            }
            .padding()
        }
        .navigationTitle("Chat")
    }
}

class ChatDetailViewModel: ObservableObject {
    @Published var messages = [Message]()
    @Published var isLoading = false
    @Published var canLoadMore = true
    private let chatId: String

    init(chatId: String) {
        self.chatId = chatId
    }

    func fetchMessages() {
        guard !isLoading, canLoadMore else { 
            print("Skipping fetchMessages: isLoading=\(isLoading), canLoadMore=\(canLoadMore)")
            return 
        }
        
        print("Fetching initial messages...")
        isLoading = true

        ApiService.shared.getMessages(chatId: chatId, before: nil) { result in
            self.isLoading = false
            switch result {
            case .success(let newMessages):
                if newMessages.isEmpty {
                    self.canLoadMore = false
                    print("No messages to load")
                } else {
                    print("Received \(newMessages.count) initial messages:")
                    for message in newMessages {
                        print("Initial message - ID: \(message.id), date: \(message.createdAt)")
                    }
                    
                    self.messages = newMessages
                    self.canLoadMore = newMessages.count == 20
                    print("Initial load complete. Total messages: \(self.messages.count), can load more: \(self.canLoadMore)")
                }
            case .failure(let error):
                print("Error fetching messages: \(error)")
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
            print("Skipping fetchMoreMessages: isLoading=\(isLoading), canLoadMore=\(canLoadMore)")
            return 
        }
        
        print("Fetching more messages...")
        isLoading = true

        // Debug message state before fetching
        print("Current message count: \(messages.count)")
        
        // Track existing message IDs to detect duplicates
        let existingMessageIds = Set(messages.map { $0.id })
        
        // Get the oldest message by checking creation dates
        let oldestMessageId = messages
            .sorted(by: { $0.getCreationDate() < $1.getCreationDate() })
            .first?.id
            
        print("Using oldest message ID: \(oldestMessageId ?? "nil")")
        
        // If we don't have any messages yet, or couldn't determine the oldest, 
        // fetch without a 'before' param
        ApiService.shared.getMessages(chatId: chatId, before: oldestMessageId) { result in
            self.isLoading = false
            switch result {
            case .success(let newMessages):
                if newMessages.isEmpty {
                    self.canLoadMore = false
                    print("No more messages to load")
                } else {
                    // Log the new messages
                    print("Received \(newMessages.count) new messages:")
                    for message in newMessages {
                        print("New message - ID: \(message.id), date: \(message.createdAt)")
                    }
                    
                    // Filter out duplicates before adding
                    let existingIds = Set(self.messages.map { $0.id })
                    let uniqueNewMessages = newMessages.filter { !existingIds.contains($0.id) }
                    
                    if uniqueNewMessages.isEmpty {
                        print("All received messages were duplicates!")
                        self.canLoadMore = false
                    } else {
                        self.messages.append(contentsOf: uniqueNewMessages)
                        print("Added \(uniqueNewMessages.count) unique messages")
                        self.canLoadMore = newMessages.count == 20
                        self.removeDuplicateMessages() // Extra safety check
                    }
                    
                    print("Total messages now: \(self.messages.count), can load more: \(self.canLoadMore)")
                }
            case .failure(let error):
                print("Error fetching messages: \(error)")
            }
        }
    }

    func createMessage(content: String) {
        guard !content.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            return
        }
        
        print("Creating new message: \(content)")
        ApiService.shared.createMessage(chatId: chatId, content: content) { result in
            switch result {
            case .success(let message):
                print("Successfully created message with ID: \(message.id)")
                self.messages.append(message)
            case .failure(let error):
                print("Error creating message: \(error)")
            }
        }
    }
    
    // Helper to remove duplicate messages
    private func removeDuplicateMessages() {
        let messageSet = Set(messages)
        if messageSet.count < messages.count {
            print("Removed \(messages.count - messageSet.count) duplicate messages")
            messages = Array(messageSet)
        }
    }
}
