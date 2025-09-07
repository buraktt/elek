import SwiftUI

private struct CommentsContentView: View {
    @Binding var comments: [Comment]
    @Binding var errorMessage: String?
    @Binding var isLoading: Bool
    @Binding var canLoadMore: Bool
    @Binding var newCommentText: String
    @Binding var isSending: Bool
    @Binding var question: Question?
    @ObservedObject var userStore: UserStore
    let type: String
    let parent: String
    let onSendComment: () -> Void
    let onReact: (Comment, String) -> Void
    let onLoadMore: () -> Void

    var body: some View {
        VStack {
            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            }
            List(comments) { comment in
                VStack(alignment: comment.createdBy == userStore.user?.id ? .trailing : .leading) {
                    HStack {
                        ProfileImageView(imageUrl: comment.profileImage, size: 40, useThumbnail: true)
                        Text(comment.name)
                            .font(.headline)
                    }
                    if type == "question" {
                        if let choiceId = comment.choice, let question = question, let choice = question.choices.first(where: { $0.id == choiceId }) {
                            Text(choice.text)
                                .font(.subheadline)
                                .padding(5)
                                .background(Color.gray.opacity(0.2))
                                .cornerRadius(5)
                        }
                    }
                    Text(comment.text)
                        .font(.body)
                    HStack {
                        // Text(comment.createdBy)
                        //     .font(.caption)
                        //     .foregroundColor(.gray)
                        Spacer()
                        HStack {
                            Button(action: {
                                onReact(comment, "like")
                            }) {
                                Image(systemName: "hand.thumbsup.fill")
                            }
                            .buttonStyle(.borderless)
                            Text("\(comment.likes)")
                            Button(action: {
                                onReact(comment, "dislike")
                            }) {
                                Image(systemName: "hand.thumbsdown.fill")
                            }
                            .buttonStyle(.borderless)
                            Text("\(comment.dislikes)")
                        }
                    }
                }
                .padding()
                .background(
                    RoundedRectangle(cornerRadius: 10)
                        .stroke(comment.createdBy == userStore.user?.id ? Color.blue : Color.gray, lineWidth: 1)
                )
                .onAppear {
                    if canLoadMore && !isLoading && comment.id == comments.last?.id {
                        onLoadMore()
                    }
                }
            }
            if isLoading {
                ProgressView()
            }
            HStack {
                TextField(LocalizedStrings.Comments.enterComment, text: $newCommentText, axis: .vertical)
                                   .lineLimit(5)
                                   .padding(8)
                                   .background(
                                       RoundedRectangle(cornerRadius: 20)
                                           .stroke(Color.gray, lineWidth: 1)
                                   )
                                   .onChange(of: newCommentText) {
                                       if newCommentText.count > 500 {
                                           newCommentText = String(newCommentText.prefix(500))
                                       }
                                   }

                Button(action: onSendComment) {
                    Image(systemName: "paperplane.fill")
                        .font(.system(size: 24))
                }
                .disabled(newCommentText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
            .padding()
        }
    }
}

struct CommentsScreen: View {
    let type: String
    let parent: String

    @State private var comments: [Comment] = []
    @State private var errorMessage: String?
    @State private var isLoading = false
    @State private var canLoadMore = true
    @State private var newCommentText = ""
    @State private var isSending = false
    @State private var question: Question?
    @StateObject private var userStore = UserStore()

    var body: some View {
        CommentsContentView(
            comments: $comments,
            errorMessage: $errorMessage,
            isLoading: $isLoading,
            canLoadMore: $canLoadMore,
            newCommentText: $newCommentText,
            isSending: $isSending,
            question: $question,
            userStore: userStore,
            type: type,
            parent: parent,
            onSendComment: sendComment,
            onReact: react,
            onLoadMore: loadComments
        )
        .onAppear(perform: onAppear)
        .navigationTitle(LocalizedStrings.Common.comment)
    }

    private func onAppear() {
        loadComments()
        if type == "question" {
            loadQuestion()
        }
        Task {
            await userStore.fetchUser()
        }
    }

    private func loadQuestion() {
        ApiService.shared.getQuestion(id: parent) { result in
            switch result {
            case .success(let question):
                self.question = question
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func loadComments() {
        guard !isLoading else { return }
        isLoading = true

        ApiService.shared.getComments(type: type, parent: parent, before: comments.last?.id) { result in
            isLoading = false
            switch result {
            case .success(let newComments):
                if newComments.isEmpty {
                    canLoadMore = false
                } else {
                    comments.append(contentsOf: newComments)
                }
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func sendComment() {
        guard !newCommentText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            return
        }

        isSending = true
        errorMessage = nil

        ApiService.shared.createComment(type: "question", parent: parent, text: newCommentText) { result in
            isSending = false
            switch result {
            case .success(let newComment):
                comments.insert(newComment, at: 0)
                newCommentText = ""
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func react(to comment: Comment, with reaction: String) {
        ApiService.shared.createReaction(type: "comment", parent: comment.id, reaction: reaction) { result in
            switch result {
            case .success(let response):
                if let response = response, let index = self.comments.firstIndex(where: { $0.id == response.parent }) {
                    self.comments[index].likes = response.likes
                    self.comments[index].dislikes = response.dislikes
                }
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }
}
struct CommentsScreen_Previews: PreviewProvider {
    static var previews: some View {
        PreviewCommentsScreen()
    }
}

struct PreviewCommentsScreen: View {
    @State private var comments: [Comment] = [
        Comment(
            id: "1",
            type: "question",
            parent: "sample-question-id",
            text: "This is a great question!",
            createdBy: "user1",
            likes: 3,
            dislikes: 0,
            createdAt: "2023-01-01T00:00:00Z",
            comments: 0,
            name: "Alice",
            profileImage: nil,
            choice: nil
        ),
        Comment(
            id: "2",
            type: "question",
            parent: "sample-question-id",
            text: "I have the same issue.",
            createdBy: "user2",
            likes: 1,
            dislikes: 1,
            createdAt: "2023-01-01T00:00:00Z",
            comments: 0,
            name: "Bob",
            profileImage: nil,
            choice: nil
        ),
        Comment(
            id: "3",
            type: "question",
            parent: "sample-question-id",
            text: "Try restarting your device.",
            createdBy: "user3",
            likes: 2,
            dislikes: 0,
            createdAt: "2023-01-01T00:00:00Z",
            comments: 0,
            name: "Charlie",
            profileImage: nil,
            choice: nil
        )
    ]
    @State private var errorMessage: String?
    @State private var isLoading = false
    @State private var canLoadMore = true
    @State private var newCommentText = ""
    @State private var isSending = false
    @State private var question: Question?
    @StateObject private var userStore = UserStore()

    var body: some View {
        CommentsContentView(
            comments: $comments,
            errorMessage: $errorMessage,
            isLoading: $isLoading,
            canLoadMore: $canLoadMore,
            newCommentText: $newCommentText,
            isSending: $isSending,
            question: $question,
            userStore: userStore,
            type: "question",
            parent: "sample-question-id",
            onSendComment: {},
            onReact: { _, _ in },
            onLoadMore: {}
        )
        .navigationTitle("Comment")
    }
}