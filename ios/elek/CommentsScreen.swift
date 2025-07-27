import SwiftUI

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
        VStack {
            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            }
            List(comments) { comment in
                VStack(alignment: .leading) {
                    HStack {
                        if let profileImage = comment.profileImage {
                            AsyncImage(url: getThumbnailURL(from: profileImage)) { image in
                                image.resizable()
                                    .aspectRatio(contentMode: .fill)
                                    .frame(width: 40, height: 40)
                                    .clipShape(Circle())
                            } placeholder: {
                                Image(systemName: "person.circle.fill")
                                    .resizable()
                                    .aspectRatio(contentMode: .fill)
                                    .frame(width: 40, height: 40)
                                    .clipShape(Circle())
                            }
                        } else {
                            Image(systemName: "person.circle.fill")
                                .resizable()
                                .aspectRatio(contentMode: .fill)
                                .frame(width: 40, height: 40)
                                .clipShape(Circle())
                        }
                        Text(comment.name)
                            .font(.headline)
                    }
                    if type == "question" {
                        if let choiceId = comment.choice, let question = question, let choice = question.choices.first(where: { $0.id == choiceId }) {
                            Text(choice.label)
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
                                react(to: comment, with: "like")
                            }) {
                                Image(systemName: "hand.thumbsup.fill")
                            }
                            .buttonStyle(.borderless)
                            Text("\(comment.likes)")
                            Button(action: {
                                react(to: comment, with: "dislike")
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
                    if self.canLoadMore && !self.isLoading && comment.id == self.comments.last?.id {
                        loadComments()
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

                Button(action: sendComment) {
                    Image(systemName: "paperplane.fill")
                        .font(.system(size: 24))
                }
                .disabled(newCommentText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
            .padding()
        }
        .onAppear(perform: onAppear)
        .navigationTitle(LocalizedStrings.Comments.commentsTitle)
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
