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
    @State private var visibleCommentIds: Set<String> = []
    @State private var visibleDateHeaderIds: Set<String> = []
    let type: String
    let parent: String
    let onSendComment: () -> Void
    let onReact: (Comment, String) -> Void
    let onLoadMore: () -> Void
    
    private static let timeFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "HH:mm"
        return f
    }()
    
    private static let dateIdFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "yyyy.MM.dd"
        return f
    }()
    
    var sortedComments: [Comment] {
        comments.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
    }
    
    var lastVisibleDate: Date? {
        let visible = sortedComments.filter { visibleCommentIds.contains($0.id) }
        let maxComment = visible.max(by: { $1.getCreationDate() < $0.getCreationDate() })
        return maxComment?.getCreationDate()
    }
    
    var lastVisibleDateId: String? {
        guard let lastVisibleDate = lastVisibleDate else { return nil }
        return Self.dateIdFormatter.string(from: lastVisibleDate)
    }
    
    var body: some View {
        ZStack(alignment: .top) {
            VStack(spacing: 0) {
            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            }
            GeometryReader { geometry in
                ScrollView {
                    LazyVStack {
                        if sortedComments.isEmpty {
                            if isLoading {
                                ProgressView()
                                    .padding()
                            } else {
                                Text("No comments yet")
                                    .foregroundColor(.gray)
                                    .padding()
                            }
                        } else {
                            ForEach(sortedComments.indices, id: \.self) { index in
                                let comment = sortedComments[index]
                                let showAvatarAndTail = shouldShowAvatarAndTail(for: index)
                                let showChoice = shouldShowChoice(for: index)
                                
                                VStack(alignment: comment.createdBy == userStore.user?.id ? .trailing : .leading) {
                                    // Avatar and bubble on the same line
                                    let isCurrentUser = comment.createdBy == userStore.user?.id
                                    
                                    HStack(alignment: .bottom, spacing: 8) {
                                        if !isCurrentUser {
                                            if showAvatarAndTail {
                                                NavigationLink(destination: ProfileView(userId: comment.createdBy)) {
                                                    ProfileImageView(imageUrl: comment.profileImage, size: 30, useThumbnail: true)
                                                }
                                                .buttonStyle(PlainButtonStyle())
                                            } else {
                                                Spacer().frame(width: 30)
                                            }
                                        }
                                        
                                        let highlightedChoice = (type == "question") ? (comment.choice.flatMap { choiceId in
                                            question?.choices.first(where: { $0.id == choiceId })?.text
                                        }) : nil
                                        
                                        ChatBubble(
                                            username: comment.name,
                                            highlight: highlightedChoice,
                                            text: comment.text,
                                            isCurrentUser: isCurrentUser,
                                            font: .body,
                                            time: Self.timeFormatter.string(from: comment.getCreationDate()),
                                            showTail: showAvatarAndTail,
                                            showChoice: showChoice
                                        )
                                        
                                        if isCurrentUser {
                                            if showAvatarAndTail {
                                                NavigationLink(destination: ProfileView(userId: comment.createdBy)) {
                                                    ProfileImageView(imageUrl: comment.profileImage, size: 30, useThumbnail: true)
                                                }
                                                .buttonStyle(PlainButtonStyle())
                                            } else {
                                                Spacer().frame(width: 30)
                                            }
                                        }
                                    }
                                    .frame(maxWidth: .infinity, alignment: isCurrentUser ? .trailing : .leading)
                                    // HStack {
                                    //     Spacer()
                                    //     // HStack {
                                    //     //     Button(action: {
                                    //     //         onReact(comment, "like")
                                    //     //     }) {
                                    //     //         Image(systemName: "hand.thumbsup.fill")
                                    //     //     }
                                    //     //     .buttonStyle(.borderless)
                                    //     //     Text("\(comment.likes)")
                                    //     //     Button(action: {
                                    //     //         onReact(comment, "dislike")
                                    //     //     }) {
                                    //     //         Image(systemName: "hand.thumbsdown.fill")
                                    //     //     }
                                    //     //     .buttonStyle(.borderless)
                                    //     //     Text("\(comment.dislikes)")
                                    //     // }
                                    // }
                                }
                                // .padding(.vertical, 8)
                                .padding(.horizontal, 8)
                                .rotationEffect(.degrees(180))
                                .scaleEffect(x: -1, y: 1, anchor: .center)
                                .onAppear {
                                    if !sortedComments.isEmpty {
                                        if sortedComments.count > 3 && comment.id == sortedComments[sortedComments.count - 3].id {
                                            onLoadMore()
                                        }
                                    }
                                }
                                .onAppear {
                                    print("DEBUG: Comment appeared: \(comment.id)")
                                    visibleCommentIds.insert(comment.id)
                                }
                                .onDisappear {
                                    print("DEBUG: Comment disappeared: \(comment.id)")
                                    visibleCommentIds.remove(comment.id)
                                }
                                if shouldShowDateHeader(for: index) {
                                    let dateId = Self.dateIdFormatter.string(from: comment.getCreationDate())
                                    HeaderView(text: comment.getCreationDate().timeAgoDisplay(), id: dateId)
                                        .onAppear {
                                            print("DEBUG: Date header appeared: \(dateId)")
                                            visibleDateHeaderIds.insert(dateId)
                                        }
                                        .onDisappear {
                                            print("DEBUG: Date header disappeared: \(dateId)")
                                            visibleDateHeaderIds.remove(dateId)
                                        }
                                }
                            }
                        }
                    }
                    .background(GeometryReader {
                        Color.clear.preference(key: ScrollOffsetPreferenceKey.self, value: $0.frame(in: .named("scroll")).minY)
                    })
                    .padding(.vertical, 20)
                    
                    if isLoading {
                        ProgressView()
                            .padding()
                            .rotationEffect(.degrees(180))
                            .scaleEffect(x: -1, y: 1, anchor: .center)
                    }
                }
                .coordinateSpace(name: "scroll")
                .onPreferenceChange(ScrollOffsetPreferenceKey.self) { value in
                    print("DEBUG: Scroll preference changed: \(value)")
                    print("DEBUG: Scroll offset: \(value), lastVisibleDateId: \(lastVisibleDateId ?? "nil"), visibleDateHeaderIds: \(visibleDateHeaderIds)")
                    if value > 100 && !isLoading && canLoadMore {
                        onLoadMore()
                    }
                }
            }
            .rotationEffect(.degrees(180))
            .scaleEffect(x: -1, y: 1, anchor: .center)
            
            HStack {
                TextField(LocalizedStrings.Comments.enterComment, text: $newCommentText, axis: .vertical)
                    .lineLimit(5)
                    .padding(.vertical,4)
                    .padding(.horizontal, 12)
                    .background(
                        RoundedRectangle(cornerRadius: 20)
                            .fill(Color(UIColor { traitCollection in
                                traitCollection.userInterfaceStyle == .dark ? UIColor.secondarySystemBackground : .white
                            }))
                            .stroke(Color(.separator), lineWidth: 1)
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
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(Color(.secondarySystemBackground))
            .overlay(alignment: .top) {
                VStack(spacing: 0) {
                    if let lastVisibleDateId = lastVisibleDateId, !visibleDateHeaderIds.contains(lastVisibleDateId) {
                        HeaderView(text: lastVisibleDate?.timeAgoDisplay() ?? "kelle", isFlipped: false, id: lastVisibleDateId)
                            .onAppear {
                                print("DEBUG: Showing sticky header for date: \(lastVisibleDateId)")
                            }
                    } else {
                        EmptyView()
                            .onAppear {
                                print("DEBUG: Hiding sticky header - lastVisibleDateId: \(lastVisibleDateId ?? "nil"), visibleDateHeaderIds: \(visibleDateHeaderIds)")
                            }
                    }
                    Rectangle()
                        .frame(height: 1)
                        .foregroundColor(Color(.separator))
                }
            }
        }
    }
    }
    
    private func shouldShowDateHeader(for index: Int) -> Bool {
        guard index < sortedComments.count else { return false }
        
        let currentComment = sortedComments[index]
        
        if index == sortedComments.count - 1 {
            return true
        }
        
        let previousCommentInDisplay = sortedComments[index + 1]
        
        return !Calendar.current.isDate(currentComment.getCreationDate(), inSameDayAs: previousCommentInDisplay.getCreationDate())
    }
    
    private func shouldShowAvatarAndTail(for index: Int) -> Bool {
        guard index < sortedComments.count else { return true }
        
        let currentComment = sortedComments[index]
        
        if index == 0 {
            return true // First comment (newest) always shows
        }
        
        let previousComment = sortedComments[index - 1]
        
        // Show if previous comment is from different user or different day (start of streak)
        return currentComment.createdBy != previousComment.createdBy ||
        !Calendar.current.isDate(currentComment.getCreationDate(), inSameDayAs: previousComment.getCreationDate())
    }
    
    private func shouldShowChoice(for index: Int) -> Bool {
        guard index < sortedComments.count else { return true }
        
        let currentComment = sortedComments[index]
        
        if index == sortedComments.count - 1 {
            return true // Last comment (oldest) always shows choice
        }
        
        let nextComment = sortedComments[index + 1]
        
        // Show choice if next comment is from different user or different day (end of streak)
        return currentComment.createdBy != nextComment.createdBy ||
        !Calendar.current.isDate(currentComment.getCreationDate(), inSameDayAs: nextComment.getCreationDate())
    }
}

struct ChatBubble: View {
    let username: String?
    let highlight: String?
    let text: String
    let isCurrentUser: Bool
    var font: Font = .caption
    var time: String? = nil
    var showTail: Bool = true
    var showChoice: Bool = true
    var currentUserColor: Color = .green
    var otherUserColor: Color = .blue
    var currentUserHighlight: Color = Color(red: 0.4, green: 0.8, blue: 0.4) // Darker green
    var otherUserHighlight: Color = Color(red: 0.4, green: 0.4, blue: 0.8) // Darker blue
    
    var body: some View {
        let maxWidth = min(280, UIScreen.main.bounds.width * 0.7)
        
        VStack(alignment: .leading, spacing: 6) {
            // HStack {
            if let username = username {
                Text(username)
                    .font(.caption2)
                    .bold()
                    .foregroundColor(.white.opacity(0.8))
                    .lineLimit(1)
            }
            // Spacer()
            
            //     if let time = time {
            //         Text(time)
            //             .font(.caption2)
            //             .foregroundColor(.white.opacity(0.8))
            //     }
            // }
            
            
            if let highlight = highlight, showChoice {
                Text(highlight)
                    .font(.caption)
                    .padding(4)
                    .fixedSize(horizontal: false, vertical: true)
                    .background(isCurrentUser ? currentUserHighlight : otherUserHighlight)
                    .foregroundColor(.white)
                    .cornerRadius(8)
            }
            HStack(alignment: .bottom) {
                Text(text)
                    .font(font)
                // .fixedSize(horizontal: false, vertical: true)
                    .multilineTextAlignment(.leading)
                if let time = time {
                    Text(time)
                        .font(.caption2)
                        .foregroundColor(.white.opacity(0.8))
                }
            }
            
            
        }
        .padding(EdgeInsets(top: 8, leading: 8, bottom: 8, trailing: 8))
        .foregroundColor(.white)
        .background(
            RoundedRectangle(cornerRadius: 6)
                .fill(isCurrentUser ? currentUserColor : otherUserColor)
                .overlay(
                    RoundedRectangle(cornerRadius: 6)
                        .stroke(isCurrentUser ? currentUserColor.opacity(0.2) : otherUserColor.opacity(0.15), lineWidth: 0.5)
                )
            //     ChatBubbleShape(isCurrentUser: isCurrentUser, showTail: showTail)
            //         .fill(isCurrentUser ? currentUserColor : otherUserColor)
        )
        .overlay(alignment: isCurrentUser ? .bottomTrailing: .bottomLeading) {
            if showTail {
                // Circle()
                //     .fill(isCurrentUser ? currentUserColor : otherUserColor)
                //     .frame(width: 6, height: 6)
                //     .overlay(
                //         Circle()
                //             .stroke((isCurrentUser ? currentUserColor.opacity(0.2) : otherUserColor.opacity(0.15)), lineWidth: 0.5)
                //     )
                //                         .offset(x: isCurrentUser ? 8 : -8, y: -3)
                
                //     .shadow(color: (isCurrentUser ? currentUserColor : otherUserColor).opacity(0.3), radius: 2, x: 0, y: 1)
            }
        }
        .frame(maxWidth: maxWidth, alignment: isCurrentUser ? .trailing : .leading)
    }
}

struct ChatBubbleShape: Shape {
    let isCurrentUser: Bool
    let showTail: Bool
    
    func path(in rect: CGRect) -> Path {
        let width = rect.width
        let height = rect.height
        
        if !showTail {
            // Simple rounded rectangle when no tail
            return Path(roundedRect: rect, cornerRadius: 12)
        }
        
        let bezierPath = UIBezierPath()
        if !isCurrentUser {
            bezierPath.move(to: CGPoint(x: 20, y: height))
            bezierPath.addLine(to: CGPoint(x: width - 15, y: height))
            bezierPath.addCurve(to: CGPoint(x: width, y: height - 15), controlPoint1: CGPoint(x: width - 8, y: height), controlPoint2: CGPoint(x: width, y: height - 8))
            bezierPath.addLine(to: CGPoint(x: width, y: 15))
            bezierPath.addCurve(to: CGPoint(x: width - 15, y: 0), controlPoint1: CGPoint(x: width, y: 8), controlPoint2: CGPoint(x: width - 8, y: 0))
            bezierPath.addLine(to: CGPoint(x: 20, y: 0))
            bezierPath.addCurve(to: CGPoint(x: 5, y: 15), controlPoint1: CGPoint(x: 12, y: 0), controlPoint2: CGPoint(x: 5, y: 8))
            bezierPath.addLine(to: CGPoint(x: 5, y: height - 10))
            bezierPath.addCurve(to: CGPoint(x: 0, y: height), controlPoint1: CGPoint(x: 5, y: height - 1), controlPoint2: CGPoint(x: 0, y: height))
            bezierPath.addLine(to: CGPoint(x: -1, y: height))
            bezierPath.addCurve(to: CGPoint(x: 12, y: height - 4), controlPoint1: CGPoint(x: 4, y: height + 1), controlPoint2: CGPoint(x: 8, y: height - 1))
            bezierPath.addCurve(to: CGPoint(x: 20, y: height), controlPoint1: CGPoint(x: 15, y: height), controlPoint2: CGPoint(x: 20, y: height))
        } else {
            bezierPath.move(to: CGPoint(x: width - 20, y: height))
            bezierPath.addLine(to: CGPoint(x: 15, y: height))
            bezierPath.addCurve(to: CGPoint(x: 0, y: height - 15), controlPoint1: CGPoint(x: 8, y: height), controlPoint2: CGPoint(x: 0, y: height - 8))
            bezierPath.addLine(to: CGPoint(x: 0, y: 15))
            bezierPath.addCurve(to: CGPoint(x: 15, y: 0), controlPoint1: CGPoint(x: 0, y: 8), controlPoint2: CGPoint(x: 8, y: 0))
            bezierPath.addLine(to: CGPoint(x: width - 20, y: 0))
            bezierPath.addCurve(to: CGPoint(x: width - 5, y: 15), controlPoint1: CGPoint(x: width - 12, y: 0), controlPoint2: CGPoint(x: width - 5, y: 8))
            bezierPath.addLine(to: CGPoint(x: width - 5, y: height - 12))
            bezierPath.addCurve(to: CGPoint(x: width, y: height), controlPoint1: CGPoint(x: width - 5, y: height - 1), controlPoint2: CGPoint(x: width, y: height))
            bezierPath.addLine(to: CGPoint(x: width + 1, y: height))
            bezierPath.addCurve(to: CGPoint(x: width - 12, y: height - 4), controlPoint1: CGPoint(x: width - 4, y: height + 1), controlPoint2: CGPoint(x: width - 8, y: height - 1))
            bezierPath.addCurve(to: CGPoint(x: width - 20, y: height), controlPoint1: CGPoint(x: width - 15, y: height), controlPoint2: CGPoint(x: width - 20, y: height))
        }
        return Path(bezierPath.cgPath)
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
    @State private var question: Question? = nil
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
            userStore.fetchUser()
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
        
        let oldestCommentId = comments.sorted(by: { $0.getCreationDate() < $1.getCreationDate() }).first?.id
        
        ApiService.shared.getComments(type: type, parent: parent, before: oldestCommentId) { result in
            isLoading = false
            switch result {
            case .success(let newComments):
                if newComments.isEmpty {
                    canLoadMore = false
                } else {
                    comments.append(contentsOf: newComments)
                    canLoadMore = newComments.count == 20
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
        Comment(
            id: "302PzP0Tf8QsT561iAloUFTDkgP",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "Kelle",
            createdBy: "2zmgpvg9eJzOOrYYK49T4qqIBTo",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-18T07:15:55.021Z",
            comments: 0,
            name: "Test",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        ),
        Comment(
            id: "302PrQZbZvCxfWGXXzY5MkjBkRL",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "Asdasdasd",
            createdBy: "2zmgpvg9eJzOOrYYK49T4qqIBTo",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-18T07:14:52.369Z",
            comments: 0,
            name: "Test",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        ),
        Comment(
            id: "302PrFQw8rLeWZ4NWQw17JjcuEW",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "Asdasdasd",
            createdBy: "2zmgpvg9eJzOOrYYK49T4qqIBTo",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-18T07:14:50.447Z",
            comments: 0,
            name: "Test",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        ),
        Comment(
            id: "302PjwrWqyvfKG29uRXV6DxdH3l",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "Asdasdasd",
            createdBy: "2zmgpvg9eJzOOrYYK49T4qqIBTo",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-18T07:13:52.3Z",
            comments: 0,
            name: "Test",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        ),
        Comment(
            id: "302PjYKJBZaBHbygcOqaTA1BuoJ",
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            text: "Asdasdasd",
            createdBy: "2zmgpvg9eJzOOrYYK49T4qqIBTo",
            likes: 0,
            dislikes: 0,
            createdAt: "2025-07-18T07:13:49.724Z",
            comments: 0,
            name: "Test",
            profileImage: "https://pp-development.elek.app/user/2zmgpvg9eJzOOrYYK49T4qqIBTo/30gl83Ec7Q4rxoovFeqtfY0Z32b.jpg",
            choice: "001u7COv2dKreK1K2jpK"
        )
    ]
    @State private var errorMessage: String?
    @State private var isLoading = false
    @State private var canLoadMore = true
    @State private var newCommentText = ""
    @State private var isSending = false
    @State private var question: Question? = Question(
        id: "001u7COv1OUCV83gVyLZ",
        text: "En 'baba' müzisyen?",
        category: "music",
        choices: [
            Choice(id: "001u7COv2dKreK1K2jpK", text: "Müslüm Gürses ", votes: 15),
            Choice(id: "001u7COv3hpPYR3w7G9R", text: "Erkin Koray", votes: 1),
            Choice(id: "001u7COv4Y0JDI4Uwezu", text: "Orhan Gencebay", votes: 0)
        ],
        votes: 16,
        skips: 0,
        likes: 0,
        dislikes: 0,
        choice: "001u7COv2dKreK1K2jpK",
        reaction: "like",
        comments: 32,
        isFollowing: false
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
            userStore: userStore,
            type: "question",
            parent: "001u7COv1OUCV83gVyLZ",
            onSendComment: {},
            onReact: { _, _ in },
            onLoadMore: {}
        )
        .navigationTitle("Comment")
        .onAppear {
            // Create a preview current user and randomly mark some comments as sent by them
            let previewUserId = "preview-current-user"
            userStore.user = User(id: previewUserId,
                                  name: "Preview User",
                                  birthday: nil,
                                  registrationCompleted: true,
                                  setupCompleted: true,
                                  categories: nil,
                                  profileImageUrl: nil,
                                  profileImage: nil,
                                  isProfileImageSafe: nil)
            
            // Randomly pick some comments to be from preview user
            comments = comments.enumerated().map { idx, c in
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
