import SwiftUI

struct ChoicesListView: View {
    let question: Question
    var body: some View {
        VStack() {
            ForEach(question.choices) { choice in
                NavigationLink(destination: VotersScreen(question: question.text, choice: choice.text, choiceId: choice.id)) {
                    let maxVotes = question.choices.map { $0.votes ?? 0 }.max() ?? 0
                    RaisedBox(
                        boxColor: choice.votes == maxVotes && maxVotes > 0
                            ? Color(.systemGreen)
                            : (question.choice == choice.id
                                ? Color(.systemBlue)
                                : Color(.secondarySystemBackground))
                    ) {
                        if (choice.votes ?? 0) > 0 {
                            ProgressView(value: (Double(choice.votes ?? 0) / Double(question.votes ?? 1)))
                                .progressViewStyle(LinearProgressViewStyle(tint: Color(.systemBlue)))
                                .frame(height: 8)
                                .cornerRadius(4)
                                .padding(.horizontal, 12)
                                .padding(.top, 12)
                                .padding(.bottom, 0)
                        }
                        HStack {
                            Text(choice.text)
                                .font(Font.custom("HelvetiHand", size: 14))
                                .foregroundColor(.primary)
                                .multilineTextAlignment(.leading)
                                .padding(.leading, 12)
                                .padding(.bottom, 12)
                                .padding(.top, 12)

                            Spacer()
                            if (choice.votes ?? 0) > 0 {
                                VStack(alignment: .trailing, spacing: 2) {
                                    Text(String(format: LocalizedStrings.Question.votes, choice.votes ?? 0))
                                        .font(Font.custom("HelvetiHand", size: 11))
                                        .foregroundColor(.secondary)
                                    Text(String(format: "%.1f%%", (Double(choice.votes ?? 0) / Double(question.votes ?? 1)) * 100))
                                        .font(Font.custom("HelvetiHand", size: 11))
                                        .foregroundColor(Color(.systemBlue))
                                }
                                .frame(minWidth: 60, alignment: .trailing)
                                .padding(.trailing, 12)
                                .padding(.bottom, 12)
                            }
                        }
                    }
                    .padding(.bottom, 4)
                    // .padding()
                    // .background(choiceBackground(isSelected: question.choice == choice.id))
                    // .cornerRadius(16)
                    // .shadow(color: .gray.opacity(0.05), radius: 4, x: 0, y: 2)
                }
            }
        }
        // .padding(.horizontal)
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
                            .foregroundColor(question.reaction == "like" ? Color(.systemBlue) : .primary)
                        Text("\(question.likes ?? 0)")
                            .font(.subheadline)
                    }
                }
                Button(action: onDislike) {
                    HStack(spacing: 4) {
                        Image(systemName: "hand.thumbsdown.fill")
                            .foregroundColor(question.reaction == "dislike" ? Color(.systemBlue) : .primary)
                        Text("\(question.dislikes ?? 0)")
                            .font(.subheadline)
                    }
                }
                NavigationLink(destination: CommentsScreen(type: "question", parent: question.id)) {
                    HStack(spacing: 4) {
                        Image(systemName: "text.bubble.fill")
                            .foregroundColor(Color(.systemPurple))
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
        RaisedButton(title: isFollowing ? LocalizedStrings.Common.unfollow : LocalizedStrings.Profile.follow, backgroundColor: isFollowing ? Color(.systemRed) : Color(.systemBlue), action: onToggle)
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
    @EnvironmentObject var navigationState: NavigationState

    private var mainContent: some View {
        VStack(spacing: 16) {
            if let question = question {
                HStack {
                    CategoryTag(category: question.category)
                    Spacer()
                }
                QuestionText(text: question.text).padding(.bottom, 8)
                ChoicesListView(question: question).padding(.bottom, 16)
                QuestionStatsView(
                    question: question,
                    onLike: likeQuestion,
                    onDislike: dislikeQuestion
                )
                FollowButtonView(isFollowing: question.isFollowing ?? false, onToggle: { toggleFollow() })
            } else if errorMessage == nil {
                ProgressView()
                    .progressViewStyle(CircularProgressViewStyle(tint: Color(.systemBlue)))
                    .scaleEffect(1.5)
                    .padding(32)
            }
            Spacer()
        }
        .animation(.easeInOut, value: question)
        .padding()
    }

    var body: some View {
        NavigationView {
            ScrollView {
                mainContent
            }
            .edgesIgnoringSafeArea(.horizontal)
            .onAppear(perform: loadQuestion)
            .onChange(of: questionId) {
                loadQuestion()
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                if errorMessage == nil {
                    ToolbarItem(placement: .navigationBarTrailing) {
                        Button(action: {
                            self.showMyQuestions = true
                        }) {
                            Image(systemName: "clock")
                                .font(.title2)
                                .foregroundColor(Color(.systemBlue))
                                // .padding(8)
                                // .background(Color(.systemGray6))
                                // .cornerRadius(12)
                                // .shadow(color: Color(.systemBlue).opacity(0.08), radius: 2, x: 0, y: 1)
                        }
                    }
                }
            }
                        .sheet(isPresented: $showMyQuestions) {

                MyQuestionsScreen(onSelectQuestion: { questionId in
                    showMyQuestions = false
                    navigationState.selectedTab = 1
                    navigationState.votedQuestionId = questionId
                })

            }

        }

        .overlay(

            Group {

                if let errorMessage = errorMessage {

                    VStack {

                        Spacer()

                        VStack {

                            Image(systemName: "wind")

                                .resizable()

                                .scaledToFit()

                                .frame(width: 100, height: 100)

                                .foregroundColor(Color(.systemGray))

                            Text(LocalizedStrings.Warnings.noLastQuestion)

                                .font(.headline)

                                .foregroundColor(Color(.systemGray))

                        }

                        Spacer()

                    }

                    .frame(maxWidth: .infinity, maxHeight: .infinity)

                    // .edgesIgnoringSafeArea(.all)

                }

            }

        )
    }

    private func loadQuestion() {
        self.errorMessage = nil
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