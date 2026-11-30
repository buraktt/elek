import SwiftUI

private struct CommentsContentView: View {
    @Binding var comments: [Comment]
    @Binding var errorMessage: String?
    @Binding var isLoading: Bool
    @Binding var canLoadMore: Bool
    @Binding var newCommentText: String
    @Binding var isSending: Bool
    @Binding var question: Question?
    @Binding var isUserLoading: Bool
    @ObservedObject var userStore: UserStore
    let type: String
    let parent: String
    // When true, hide avatars and tails in the list (bubble-only UI)
    let bubbleOnly: Bool
    let onSendComment: () -> Void
    let onReact: (Comment, String) -> Void
    let onLoadMore: () -> Void
    // Optional provider to build a highlight view for an item. If nil, BubbleListView
    // will not render a custom highlight view (it may fall back to its own simple rendering).
    let highlightViewProvider: ((Int, [Comment]) -> AnyView?)?
    // Delegate for deciding whether to show a highlighted choice/badge for a comment
    let shouldShowChoice: (Int, [Comment]) -> Bool

    var body: some View {
        VStack(spacing: 0) {
            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .font(.elekBodySmall)
                    .foregroundColor(ElekColor.error)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, ElekSpacing.lg)
                    .padding(.vertical, ElekSpacing.sm)
            }

            // Delegate list rendering and inversion behavior to BubbleListView
            BubbleListView(
                items: $comments,
                isLoading: $isLoading,
                canLoadMore: $canLoadMore,
                userStore: userStore,
                type: type,
                question: question,
                bubbleOnly: bubbleOnly,
                onLoadMore: onLoadMore,
                shouldShowHighlight: shouldShowChoice,
                highlightViewProvider: highlightViewProvider,
                onReply: nil
            )

            // Input area (reusable)
            InputBarView(
                placeholder: LocalizedStrings.Comments.enterComment,
                text: $newCommentText,
                maxLength: 500,
                lineLimit: 5,
                filled: true,
                strokeColor: ElekColor.hairline,
                onSend: onSendComment
            )
        }
    }
}

struct CommentsScreen: View {
    let type: String
    let parent: String
    /// When true, this screen was opened from the QuestionScreen so the
    /// preview at the top should not navigate back to the question (avoids
    /// pushing the same screen again).
    let openedFromQuestionScreen: Bool

    @State private var comments: [Comment] = []
    @State private var errorMessage: String?
    @State private var loadErrorMessage: String?
    @State private var notVotedQuestionId: String? = nil
    @State private var showVoteScreenForNotVoted = false
    @State private var isLoading = false
    @State private var canLoadMore = true
    @State private var newCommentText = ""
    @State private var isSending = false
    @State private var question: Question? = nil
    @State private var isUserLoading = true
    @EnvironmentObject var navigationState: NavigationState
    @StateObject private var userStore = UserStore()

    var body: some View {
        VStack(spacing: 0) {
            // The oversized title replaces the navigation bar title; the bar keeps the back arrow.
            ElekScreenHeader(title: LocalizedStrings.Common.comment, accent: ElekColor.mint)

            // Always show the question preview at the top. If we have a
            // NOT_VOTED condition we hide the comments list and input below,
            // but still show the question so the user knows what they're
            // answering.
            // Make the preview pressable and push a QuestionScreen onto the
            // navigation stack (same behavior as feed items). If there's no
            // question id yet, render the preview without navigation.
            Group {
                if let id = question?.id, !openedFromQuestionScreen {
                    NavigationLink(destination: QuestionScreen(questionId: id, embeddedInTab: false)) {
                        QuestionPreview(questionText: question?.text ?? "", choiceText: nil)
                    }
                    .buttonStyle(PlainButtonStyle())
                } else {
                    QuestionPreview(questionText: question?.text ?? "", choiceText: nil)
                }
            }
            .background(
                RoundedRectangle(cornerRadius: ElekRadius.card)
                    .fill(ElekColor.blueMist)
            )
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.bottom, ElekSpacing.md)

            // If we have a NOT_VOTED condition (loadErrorMessage set and we
            // remembered notVotedQuestionId), don't render the comments list or
            // the input area. Leave the overlay (below) to show the call-to-action.
            if loadErrorMessage != nil && notVotedQuestionId != nil {
                // Render an empty spacer to keep layout stable; overlay will
                // provide the CTA.
                Spacer()
            } else {
                CommentsContentView(
                    comments: $comments,
                    errorMessage: $errorMessage,
                    isLoading: $isLoading,
                    canLoadMore: $canLoadMore,
                    newCommentText: $newCommentText,
                    isSending: $isSending,
                    question: $question,
                    isUserLoading: $isUserLoading,
                    userStore: userStore,
                    type: type,
                    parent: parent,
                    bubbleOnly: false,
                    onSendComment: sendComment,
                    onReact: react,
                    onLoadMore: loadComments,
                    highlightViewProvider: { idx, items in
                        guard idx < items.count else { return nil }
                        let item = items[idx]
                        if type == "question", let choiceId = item.choiceId, let text = question?.choices.first(where: { $0.id == choiceId })?.text {
                            return AnyView(
                                Text(text)
                                    .font(.elekCaption)
                                    .foregroundColor(ElekColor.ink)
                                    .padding(ElekSpacing.xs)
                                    .fixedSize(horizontal: false, vertical: true)
                                    .background(item.authorId == userStore.user?.id ? ElekColor.mintMist : ElekColor.peachMist)
                                    .cornerRadius(ElekRadius.button)
                            )
                        }
                        return nil
                    },
                    shouldShowChoice: shouldShowChoice
                )
            }
        }
        .onAppear(perform: onAppear)
        .overlay(
            Group {
                if let msg = loadErrorMessage {
                    VStack {
                        Spacer()
                        PastelCard(padding: ElekSpacing.xl) {
                            Image(systemName: "wind")
                                .resizable()
                                .scaledToFit()
                                .frame(width: 56, height: 56)
                                .foregroundColor(ElekColor.inkFaint)
                                .padding(.bottom, ElekSpacing.xs)
                            Text(msg)
                                .font(.elekHeadline)
                                .foregroundColor(ElekColor.ink)
                                .multilineTextAlignment(.leading)
                            if let _ = notVotedQuestionId {
                                RaisedButton(title: LocalizedStrings.Question.answerButton, backgroundColor: ElekColor.pink) {
                                    self.showVoteScreenForNotVoted = true
                                }
                                .padding(.top, ElekSpacing.sm)
                            }
                        }
                        .padding(.horizontal, ElekSpacing.xl)
                        Spacer()
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
        )

        .sheet(isPresented: $showVoteScreenForNotVoted) {
            VoteScreen(isPresented: $showVoteScreenForNotVoted, navigationState: navigationState, questionId: notVotedQuestionId, onSubmit: {
                // After voting, reload question and comments
                self.loadQuestion()
                self.loadComments()
            })
        }
        .elekCanvas()
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func onAppear() {
        // For questions, load the question first. If successful, then load comments.
        if type == "question" {
            loadQuestion()
        } else {
            loadComments()
        }
        Task {
            await userStore.fetchUser()
            isUserLoading = false
        }
    }

    private func loadQuestion() {
        loadErrorMessage = nil
        // Clear any transient inline error so successful loads remove the message
        errorMessage = nil

        ApiService.shared.getQuestion(id: parent) { result in
            switch result {
            case let .success(question):
                self.question = question

                // Clear inline error when question successfully loaded
                self.errorMessage = nil
                // After successfully loading question, load comments
                self.loadComments()
            case let .failure(error):
                if let apiError = error as? ApiError, apiError.code == "NOT_VOTED" {
                    self.loadErrorMessage = LocalizedStrings.Question.notVotedMessage
                    self.errorMessage = self.loadErrorMessage
                    self.notVotedQuestionId = parent
                } else {
                    self.loadErrorMessage = error.localizedDescription
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    private func loadComments() {
        guard !isLoading else { return }
        // Clear any inline error while (re)loading comments
        errorMessage = nil

        isLoading = true

        let oldestComment = comments.min(by: { $0.getCreationDate() < $1.getCreationDate() })
        let oldestCommentId = oldestComment?.id

        ApiService.shared.getComments(type: type, parent: parent, before: oldestCommentId) { result in
            isLoading = false

            switch result {
            case let .success(newComments):
                // Clear inline error on successful comments load
                self.errorMessage = nil
                if newComments.isEmpty {
                    canLoadMore = false
                } else {
                    comments.append(contentsOf: newComments)
                    canLoadMore = newComments.count == 20
                }
            case let .failure(error):
                // If comments endpoint returns NOT_VOTED, mirror QuestionScreen behavior
                if let apiError = error as? ApiError, apiError.code == "NOT_VOTED" {
                    self.loadErrorMessage = LocalizedStrings.Question.notVotedMessage
                    self.errorMessage = self.loadErrorMessage
                    self.notVotedQuestionId = parent
                } else {
                    self.errorMessage = error.localizedDescription
                }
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
            case let .success(newComment):
                comments.insert(newComment, at: 0)
                newCommentText = ""
            case let .failure(error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func react(to comment: Comment, with reaction: String) {
        ApiService.shared.createReaction(type: "comment", parent: comment.id, reaction: reaction) { result in
            switch result {
            case let .success(response):
                if let response = response, let index = self.comments.firstIndex(where: { $0.id == response.parent }) {
                    self.comments[index].likes = response.likes
                    self.comments[index].dislikes = response.dislikes
                }
            case let .failure(error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    /// Decide whether to show the highlighted choice for a comment at `index` in `items`.
    /// Logic mirrors previous behavior from BubbleListView: show the highlight when the
    /// next item is from a different author or a different day.
    private func shouldShowChoice(index: Int, items: [Comment]) -> Bool {
        guard index < items.count else { return true }

        let current = items[index]
        if index == items.count - 1 {
            return true
        }

        let next = items[index + 1]
        return current.createdBy != next.createdBy ||
            !Calendar.current.isDate(current.getCreationDate(), inSameDayAs: next.getCreationDate())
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
            id: "30Db9IU1KaeqcuVQFkw7o8lfs0P",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "This is a yorum 2 asd asd asd asd asd asd asd asjdhjgashgd ajsdhg ajshdg ajshdg ajsdgajsdgajsdgajsdgasjdg",
            createdBy: "2zmgpvg9eJzOOrYYK49T4qqIBTo",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-22T06:15:37.276Z",
            comments: 0,
            name: "Test",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        ),
        Comment(
            id: "30Dar0BUh8GJSiNLLAJEGmzQECX",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "This is a yorum 2",
            createdBy: "kelle",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-22T06:13:11.454Z",
            comments: 0,
            name: "asdasd asd ",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        ),
        Comment(
            id: "30DYoWgjoFo2RsdBTyl6qmiEysE",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "This is a yorum 2",
            createdBy: "kelle",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-22T05:56:25.967Z",
            comments: 0,
            name: "asdasdasdasdasd",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        ),
        Comment(
            id: "302QCBWbDUvXGX6RhEXTVwns8fy",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "Paca",
            createdBy: "2zmgpvg9eJzOOrYYK49T4qqIBTo",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-18T07:17:37.35Z",
            comments: 0,
            name: "Test",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        ),
        Comment(
            id: "302Q1Cfcf3kMo6GgGYx2Vk4YGGk",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "Kelle",
            createdBy: "2zmgpvg9eJzOOrYYK49T4qqIBTo",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-18T07:16:10.442Z",
            comments: 0,
            name: "Test",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        ),
    ]
    @State private var errorMessage: String?
    @State private var isLoading = false
    @State private var canLoadMore = true
    @State private var newCommentText = ""
    @State private var isSending = false
    @State private var isUserLoading = false
    @State private var question: Question? = Question(
        id: "001u7COv1OUCV83gVyLZ",
        text: "En 'baba' müzisyen?",
        category: "music",
        choices: [
            Choice(id: "001u7COv2dKreK1K2jpK", text: "Müslüm Gürses ", votes: 15),
            Choice(id: "001u7COv3hpPYR3w7G9R", text: "Erkin Koray", votes: 1),
            Choice(id: "001u7COv4Y0JDI4Uwezu", text: "Orhan Gencebay", votes: 0),
        ],
        votes: 16,
        skips: 0,
        likes: 0,
        dislikes: 0,
        choice: "001u7COv2dKreK1K2jpK",
        reaction: "like",
        comments: 32,
        isFollowing: false,
        createdBy: "user123",
        createdByName: "Test User",
        createdByProfileImage: nil
    )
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
            isUserLoading: $isUserLoading,
            userStore: userStore,
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            bubbleOnly: false,
            onSendComment: {},
            onReact: { _, _ in },
            onLoadMore: {},
            highlightViewProvider: { idx, items in
                guard idx < items.count else { return nil }
                let item = items[idx]
                if let choiceId = item.choiceId, let text = question?.choices.first(where: { $0.id == choiceId })?.text {
                    return AnyView(
                        Text(text)
                            .font(.elekCaption)
                            .foregroundColor(ElekColor.ink)
                            .padding(ElekSpacing.xs)
                            .fixedSize(horizontal: false, vertical: true)
                            .background(item.authorId == userStore.user?.id ? ElekColor.mintMist : ElekColor.peachMist)
                            .cornerRadius(ElekRadius.button)
                    )
                }
                return nil
            },
            shouldShowChoice: { idx, items in
                guard idx < items.count else { return true }
                let current = items[idx]
                if idx == items.count - 1 {
                    return true
                }
                let next = items[idx + 1]
                return current.createdBy != next.createdBy ||
                    !Calendar.current.isDate(current.getCreationDate(), inSameDayAs: next.getCreationDate())
            }
        )
        .navigationTitle("Comment")
        .onAppear {
            // Create a preview current user and randomly mark some comments as sent by them
            let previewUserId = "preview-current-user"
            userStore.user = User(id: previewUserId,
                                  name: "Preview User",
                                  birthday: nil,
                                  categories: nil,
                                  profileImageUrl: nil,
                                  profileImage: nil,
                                  isProfileImageSafe: nil)

            // Randomly pick some comments to be from preview user
            comments = comments.enumerated().map { _, c in
                if Bool.random() {
                    return Comment(id: c.id,
                                   type: c.type,
                                   parent: c.parent,
                                   text: c.text,
                                   createdBy: previewUserId,
                                   likes: c.likes,
                                   dislikes: c.dislikes,
                                   createdAt: c.createdAt,
                                   comments: c.comments,
                                   name: c.name,
                                   profileImage: c.profileImage,
                                   choice: c.choice)
                }
                return c
            }
        }
    }
}
