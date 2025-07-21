import SwiftUI

struct ChatScreen: View {
    @StateObject private var viewModel = ChatViewModel()
    @EnvironmentObject var userStore: UserStore

    var body: some View {
        NavigationView {
            List {
                ForEach(viewModel.chats) { chat in
                    NavigationLink(destination: ChatDetailScreen(chatId: chat.id)) {
                        VStack(alignment: .leading) {
                            HStack {
                                if let participant = chat.participants.first(where: { $0.userId != userStore.user?.id }) {
                                    if let imageUrl = participant.profileImage, let url = URL(string: imageUrl) {
                                        AsyncImage(url: url) { image in
                                            image.resizable()
                                        } placeholder: {
                                            Image(systemName: "person.circle.fill")
                                                .resizable()
                                                .aspectRatio(contentMode: .fit)
                                                .frame(width: 40, height: 40)
                                                .foregroundColor(.gray)
                                        }
                                        .aspectRatio(contentMode: .fill)
                                        .frame(width: 40, height: 40)
                                        .clipShape(Circle())
                                    } else {
                                        Image(systemName: "person.circle.fill")
                                            .resizable()
                                            .aspectRatio(contentMode: .fit)
                                            .frame(width: 40, height: 40)
                                            .foregroundColor(.gray)
                                    }
                                    Text(participant.name)
                                        .font(.headline)
                                } else {
                                    Image(systemName: "person.circle.fill")
                                        .resizable()
                                        .aspectRatio(contentMode: .fit)
                                        .frame(width: 40, height: 40)
                                        .foregroundColor(.gray)
                                    Text(LocalizedStrings.Chat.unknownUser)
                                        .font(.headline)
                                }


                                Spacer()
                                Text(formatDate(chat.updatedAt))
                                    .font(.caption)
                                    .foregroundColor(.gray)
                            }
                            HStack {
                                Text(chat.lastMessageContent ?? "")
                                    .font(.subheadline)
                                    .foregroundColor(.gray)
                                    .lineLimit(1)
                                Spacer()
                                if isUnread(chat: chat) {
                                    Circle()
                                        .foregroundColor(.blue)
                                        .frame(width: 10, height: 10)
                                }
                            }
                        }
                    }
                    .onAppear {
                        viewModel.loadMoreContentIfNeeded(currentItem: chat)
                    }
                }
                if viewModel.isLoading {
                    ProgressView()
                }
            }
            .navigationTitle(LocalizedStrings.Chat.chatsTitle)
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
        let formatter = DateFormatter()
        formatter.dateStyle = .short
        formatter.timeStyle = .short
        return formatter.string(from: date)
    }
}

class ChatViewModel: ObservableObject {
    @Published var chats = [Chat]()
    @Published var isLoading = false
    private var canLoadMore = true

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
