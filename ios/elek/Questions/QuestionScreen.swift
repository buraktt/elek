import SwiftUI

struct ChoicesListView: View {
    let question: Question
    var body: some View {
        VStack(spacing: 16) {
            ForEach(question.choices) { choice in
                NavigationLink(destination: VotersScreen(question: question.label, choice: choice.label, choiceId: choice.id)) {
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text(choice.label)
                                .font(Font.custom("HelvetiHand", size: 14))
                                .fontWeight(.semibold)
                                .foregroundColor(.primary)
                                .multilineTextAlignment(.leading)

                            Spacer()
                            if (choice.votes ?? 0) > 0 {
                                VStack(alignment: .trailing, spacing: 2) {
                                    Text(String(format: LocalizedStrings.Question.votes, choice.votes ?? 0))
                                        .font(Font.custom("HelvetiHand", size: 11))
                                        .foregroundColor(.secondary)
                                    Text(String(format: "%.1f%%", (Double(choice.votes ?? 0) / Double(question.votes ?? 1)) * 100))
                                        .font(Font.custom("HelvetiHand", size: 11))
                                        .foregroundColor(.blue)
                                }
                                .frame(minWidth: 60, alignment: .trailing)
                            }
                        }
                        ProgressView(value: (Double(choice.votes ?? 0) / Double(question.votes ?? 1)))
                            .progressViewStyle(LinearProgressViewStyle(tint: .blue))
                            .frame(height: 8)
                            .background(Color(.systemGray6))
                            .cornerRadius(4)
                    }
                    .padding()
                    .background(choiceBackground(isSelected: question.choice == choice.id))
                    .cornerRadius(16)
                    .shadow(color: .gray.opacity(0.05), radius: 4, x: 0, y: 2)
                }
            }
        }
        .padding(.horizontal)
    }
    
    private func choiceBackground(isSelected: Bool) -> AnyView {
        if isSelected {
            return AnyView(LinearGradient(gradient: Gradient(colors: [.green.opacity(0.2), .blue.opacity(0.1)]), startPoint: .topLeading, endPoint: .bottomTrailing))
        } else {
            return AnyView(Color(.systemBackground))
        }
    }
}

struct QuestionStatsView: View {
    let question: Question
    let onLike: () -> Void
    let onDislike: () -> Void
    var body: some View {
        VStack(spacing: 16) {
            HStack(spacing: 16) {
                StatCard(number: question.votes ?? 0, label: "Votes")
                StatCard(number: question.skips ?? 0, label: "Skips")
                StatCard(number: question.comments ?? 0, label: "Comments")
            }
            HStack(spacing: 16) {
                Button(action: onLike) {
                    HStack(spacing: 4) {
                        Image(systemName: "hand.thumbsup.fill")
                            .foregroundColor(question.reaction == "like" ? .blue : .primary)
                        Text("\(question.likes ?? 0)")
                            .font(.subheadline)
                    }
                }
                Button(action: onDislike) {
                    HStack(spacing: 4) {
                        Image(systemName: "hand.thumbsdown.fill")
                            .foregroundColor(question.reaction == "dislike" ? .blue : .primary)
                        Text("\(question.dislikes ?? 0)")
                            .font(.subheadline)
                    }
                }
                NavigationLink(destination: CommentsScreen(type: "question", parent: question.id)) {
                    HStack(spacing: 4) {
                        Image(systemName: "text.bubble.fill")
                            .foregroundColor(.purple)
                        Text("Comments")
                            .font(.subheadline)
                    }
                }
            }
        }
        .padding(.horizontal)
        .padding(.vertical, 8)
    }
}

struct FollowButtonView: View {
    let isFollowing: Bool
    let onToggle: () -> Void
    var body: some View {
        Button(action: onToggle) {
            Text(isFollowing ? LocalizedStrings.Profile.unfollow : LocalizedStrings.Profile.follow)
                .font(.headline)
                .padding(.vertical, 12)
                .padding(.horizontal, 32)
                .background(isFollowing ? LinearGradient(gradient: Gradient(colors: [.gray, .secondary]), startPoint: .leading, endPoint: .trailing) : LinearGradient(gradient: Gradient(colors: [.blue, .purple]), startPoint: .leading, endPoint: .trailing))
                .foregroundColor(.white)
                .cornerRadius(20)
                .shadow(color: .blue.opacity(0.12), radius: 8, x: 0, y: 4)
        }
        .padding(.vertical, 8)
    }
}

struct QuestionScreen: View {
    let questionId: String?
    @State private var question: Question?
    @State private var errorMessage: String?
    @State private var showVoteScreen = false
    @State private var submittedQuestionId: String? = nil
    @State private var isQuestionScreenActive = false
    @State private var showMyQuestions = false

    var body: some View {
        NavigationView {
            ZStack {
                LinearGradient(gradient: Gradient(colors: [.white, .blue.opacity(0.08), .purple.opacity(0.08)]), startPoint: .top, endPoint: .bottom)
                    .ignoresSafeArea()
                ScrollView {
                    VStack(spacing: 24) {
                        if let question = question {
                            QuestionLabel(label: question.label)
                            ChoicesListView(question: question)
                            QuestionStatsView(
                                question: question,
                                onLike: likeQuestion,
                                onDislike: dislikeQuestion
                            )
                            FollowButtonView(isFollowing: question.isFollowing ?? false, onToggle: { toggleFollow() })
                        } else if let errorMessage = errorMessage {
                            Text(errorMessage)
                                .foregroundColor(.red)
                                .font(.headline)
                                .padding()
                                .background(Color(.systemGray6))
                                .cornerRadius(16)
                                .shadow(color: .red.opacity(0.08), radius: 4, x: 0, y: 2)
                        } else {
                            ProgressView()
                                .progressViewStyle(CircularProgressViewStyle(tint: .blue))
                                .scaleEffect(1.5)
                                .padding(32)
                        }
                        Spacer()
                    }
                    .padding(.top, 24)
                }
            }
            .onAppear(perform: loadQuestion)
            .onChange(of: questionId) {
                loadQuestion()
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    if let question = question {
                        CategoryTag(category: question.category)
                    }
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: {
                        self.showMyQuestions = true
                    }) {
                        Image(systemName: "clock")
                            .font(.title2)
                            .foregroundColor(.blue)
                            .padding(8)
                            .background(Color(.systemGray6))
                            .cornerRadius(12)
                            .shadow(color: .blue.opacity(0.08), radius: 2, x: 0, y: 1)
                    }
                }
            }
            .sheet(isPresented: $showMyQuestions) {
                MyQuestionsScreen()
            }
        }
    }

    private func loadQuestion() {
        if let questionId = questionId {
            ApiService.shared.getQuestion(id: questionId) { result in
                switch result {
                case .success(let question):
                    self.question = question
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        } else {
            ApiService.shared.getLastQuestion() { result in
                switch result {
                case .success(let question):
                    self.question = question
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    private func toggleFollow() {
        guard var question = question else { return }

        if question.isFollowing ?? false {
            ApiService.shared.unfollow(type: "question", parent: question.id) { result in
                switch result {
                case .success:
                    question.isFollowing = false
                    self.question = question
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        } else {
            ApiService.shared.follow(type: "question", parentId: question.id) { result in
                switch result {
                case .success:
                    question.isFollowing = true
                    self.question = question
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    private func likeQuestion() {
        guard let question = question else { return }
        ApiService.shared.createReaction(type: "question", parent: question.id, reaction: "like") { result in
            switch result {
            case .success(let response):
                if let response = response {
                    self.question?.likes = response.likes
                    self.question?.dislikes = response.dislikes
                    self.question?.reaction = "like"
                }
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func dislikeQuestion() {
        guard let question = question else { return }
        ApiService.shared.createReaction(type: "question", parent: question.id, reaction: "dislike") { result in
            switch result {
            case .success(let response):
                if let response = response {
                    self.question?.likes = response.likes
                    self.question?.dislikes = response.dislikes
                    self.question?.reaction = "dislike"
                }
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

}

#Preview {
    QuestionScreen(questionId: "sample-question-id")
}