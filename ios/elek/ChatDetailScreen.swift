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
                    VStack {
                        ForEach(viewModel.messages.sorted(by: { $0.createdAt > $1.createdAt })) { message in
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
                        }
                    }
                    .background(GeometryReader {
                        Color.clear.preference(key: ScrollOffsetPreferenceKey.self, value: $0.frame(in: .named("scroll")).minY)
                    })
                    if viewModel.isLoading {
                        ProgressView()
                    }
                }
                .coordinateSpace(name: "scroll")
                .onPreferenceChange(ScrollOffsetPreferenceKey.self) { value in
                    if value < geometry.size.height - 200 {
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
    private var canLoadMore = true
    private let chatId: String

    init(chatId: String) {
        self.chatId = chatId
    }

    func fetchMessages() {
        guard !isLoading, canLoadMore else { return }
        isLoading = true

        ApiService.shared.getMessages(chatId: chatId, before: nil) { result in
            self.isLoading = false
            switch result {
            case .success(let newMessages):
                self.messages = newMessages
                self.canLoadMore = newMessages.count == 20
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
        guard !isLoading, canLoadMore else { return }
        isLoading = true

        let before = messages.sorted(by: { $0.createdAt < $1.createdAt }).first?.id
        ApiService.shared.getMessages(chatId: chatId, before: before) { result in
            self.isLoading = false
            switch result {
            case .success(let newMessages):
                self.messages.append(contentsOf: newMessages)
                self.canLoadMore = newMessages.count == 20
            case .failure(let error):
                print("Error fetching messages: \(error)")
            }
        }
    }

    func createMessage(content: String) {
        ApiService.shared.createMessage(chatId: chatId, content: content) { result in
            switch result {
            case .success(let message):
                self.messages.append(message)
            case .failure(let error):
                print("Error creating message: \(error)")
            }
        }
    }
}
