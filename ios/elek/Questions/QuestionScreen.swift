import SwiftUI

struct QuestionScreen: View {
    let questionId: String?
    @State private var question: Question?
    @State private var errorMessage: String?
    @State private var loadErrorMessage: String?
    @State private var notVotedQuestionId: String? = nil
    @State private var showVoteScreenForNotVoted = false
    @State private var showVoteScreen = false
    @State private var submittedQuestionId: String? = nil
    @State private var isQuestionScreenActive = false
    @State private var showMyQuestions = false
    @State private var showAllChoices = false
    @EnvironmentObject var navigationState: NavigationState

    let embeddedInTab: Bool

    private var mainContent: some View {
        VStack(spacing: 16) {
            if let question = question {
                // Category tag and clock button moved to the top of the content (left/right)
                HStack(alignment: .center) {
                    Spacer()
                }
                .padding(.horizontal, 4)

                Text(question.text)
                    .font(.system(size: 20, weight: .semibold))
                    .padding(.bottom, 8)
                    .frame(maxWidth: .infinity, alignment: .center)
                    .multilineTextAlignment(.center)
                VStack() {
                    ForEach(question.choices.sorted(by: { ($0.votes ?? 0) > ($1.votes ?? 0) })) { choice in
                        if (choice.votes ?? 0) > 0 {
                            NavigationLink(destination: VotersScreen(question: question.text, choice: choice.text, choiceId: choice.id)) {
                                choiceView(for: choice, question: question)
                            }
                        } else {
                            choiceView(for: choice, question: question)
                        }
                    }
                }
                // .padding(.bottom, 16)
                // All choices shown unconditionally

                // Like, Dislike, Follow buttons (moved here)
                HStack(spacing: 16) {
                    Button(action: likeQuestion) {
                        HStack(spacing: 6) {
                            Image("fire")
                                .renderingMode(.template)
                                .resizable()
                                .frame(width: 20, height: 20)
                                .foregroundColor(.white)
                            Text(LocalizedStrings.Question.mis)
                                .font(.system(size: 16))
                            ZStack(alignment: .center) {
                                // Invisible badge for height only, width 0
                                Color.clear
                                    .frame(width: 0, height: 22)
                                if (question.likes ?? 0) > 0 {
                                    Text("\(question.likes ?? 0)")
                                        .font(.system(size: 12, weight: .bold))
                                        .foregroundColor(.white)
                                        .padding(4)
                                        .background(Color.red)
                                        .clipShape(Circle())
                                }
                            }
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .foregroundColor(.white)
                        .background(question.reaction == "like" ? Color(.systemBlue) : Color(.systemGray))
                        .cornerRadius(16)
                        .shadow(color: Color.gray.opacity(0.3), radius: 0, x: 0, y: 2)
                    }
                    Button(action: dislikeQuestion) {
                        HStack(spacing: 6) {
                            Image("poop")
                                .renderingMode(.template)
                                .resizable()
                                .frame(width: 20, height: 20)
                                .foregroundColor(.white)
                            Text(LocalizedStrings.Question.pis)
                                .font(.system(size: 16))
                            ZStack(alignment: .center) {
                                // Invisible badge for height only, width 0
                                Color.clear
                                    .frame(width: 0, height: 22)
                                if (question.dislikes ?? 0) > 0 {
                                    Text("\(question.dislikes ?? 0)")
                                        .font(.system(size: 12, weight: .bold))
                                        .foregroundColor(.white)
                                        .padding(4)
                                        .background(Color.red)
                                        .clipShape(Circle())
                                }
                            }
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .foregroundColor(.white)
                        .background(question.reaction == "dislike" ? Color(.systemBlue) : Color(.systemGray))
                        .cornerRadius(16)
                        .shadow(color: Color.gray.opacity(0.3), radius: 0, x: 0, y: 2)
                    }
                    Button(action: { toggleFollow() }) {
                        HStack(spacing: 6) {
                            Image("footsteps")
                                .renderingMode(.template)
                                .resizable()
                                .frame(width: 20, height: 20)
                                .foregroundColor(.white)
                            Text(question.isFollowing ?? false ? LocalizedStrings.Common.unfollow : LocalizedStrings.Profile.follow)
                                .font(.system(size: 16))
                            // Invisible badge for height consistency
                            ZStack(alignment: .center) {
                                Color.clear
                                    .frame(width: 0, height: 22)
                            }
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .foregroundColor(.white)
                        .background(question.isFollowing ?? false ? Color(.systemRed) : Color(.systemBlue))
                        .cornerRadius(16)
                        .shadow(color: Color.gray.opacity(0.3), radius: 0, x: 0, y: 2)
                    }
                }
                .padding(.horizontal, 4)
                .padding(.vertical, 8)

                // Stats and comments
                VStack(spacing: 16) {
                    HStack(spacing: 16) {
                        VStack(spacing: 4) {
                            Text("\(question.votes ?? 0)")
                                .font(.system(size: 20))
                                .foregroundColor(.primary)
                            Text("Votes")
                                .font(.system(size: 14))
                                .foregroundColor(.purple.opacity(0.8))
                        }
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color(.systemBackground))
                        .border(Color.primary.opacity(0.2), width: 1)
                        .cornerRadius(12)
                        VStack(spacing: 4) {
                            Text("\(question.skips ?? 0)")
                                .font(.system(size: 20))
                                .foregroundColor(.primary)
                            Text("Skips")
                                .font(.system(size: 14))
                                .foregroundColor(.purple.opacity(0.8))
                        }
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color(.systemBackground))
                        .cornerRadius(12)
                        VStack(spacing: 4) {
                            Text("\(question.comments ?? 0)")
                                .font(.system(size: 20))
                                .foregroundColor(.primary)
                            Text("Comments")
                                .font(.system(size: 14))
                                .foregroundColor(.purple.opacity(0.8))
                        }
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color(.systemBackground))
                        .border(Color.primary.opacity(0.2), width: 1)
                        .cornerRadius(12)
                    }
                    HStack(spacing: 16) {
                        NavigationLink(destination: CommentsScreen(type: "question", parent: question.id, openedFromQuestionScreen: true)) {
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
        if embeddedInTab {
            NavigationView {
                ZStack {
                    Color(UIColor.systemBackground)
                        .edgesIgnoringSafeArea(.all)

                    ScrollView {
                        mainContent
                    }
                    .scrollContentBackground(.hidden)
                    .edgesIgnoringSafeArea(.horizontal)
                    .onAppear {
                        loadQuestion()
                    }
                    .onChange(of: questionId) { _, newValue in
                        // Only reload when a non-nil questionId is provided. If the
                        // parameter becomes nil (for example after navigationState
                        // is cleared) we should not reload because that would fall
                        // back to fetching the last question and overwrite the
                        // currently-displayed question.
                        if newValue != nil {
                            loadQuestion()
                        }
                    }
                    .onChange(of: navigationState.votedQuestionId) { _, newValue in
                        // Only reload when a new votedQuestionId is set; ignore when it's
                        // cleared to avoid fetching the last question and overwriting
                        // an explicitly-selected question.
                        if newValue != nil {
                            loadQuestion()
                        }
                    }
                }
                .navigationBarHidden(false)
                .toolbar {
                    ToolbarItem(placement: .principal) {
                        if let question = question {
                            CategoryTag(categoryId: question.category)
                        }
                    }
                    ToolbarItem(placement: .navigationBarTrailing) {
                        // History button moved to the right of toolbar
                        if navigationState.selectedTab == 1 {
                            Button(action: {
                                self.showMyQuestions = true
                            }) {
                                Image(systemName: "clock")
                                    .font(.title2)
                                    .foregroundColor(Color(.systemBlue))
                            }
                        }
                    }
                }
            }
            .sheet(isPresented: $showMyQuestions) {
                MyQuestionsScreen(onSelectQuestion: { questionId in
                    showMyQuestions = false
                    // Ensure the votedQuestionId is set before switching tabs so
                    // QuestionScreen reads the correct id on appear.
                    navigationState.votedQuestionId = questionId
                    navigationState.selectedTab = 1
                })
            }
            .overlay(
                Group {
                    if let msg = loadErrorMessage {
                        VStack {
                            Spacer()
                            VStack(spacing: 12) {
                                Image(systemName: "wind")
                                    .resizable()
                                    .scaledToFit()
                                    .frame(width: 100, height: 100)
                                    .foregroundColor(Color(.systemGray))
                                Text(msg)
                                    .font(.headline)
                                    .foregroundColor(Color(.systemGray))
                                if let id = notVotedQuestionId {
                                    Button(action: {
                                        self.showVoteScreenForNotVoted = true
                                    }) {
                                        Text(LocalizedStrings.Question.answerButton)
                                            .font(.system(size: 16, weight: .semibold))
                                            .padding(.horizontal, 16)
                                            .padding(.vertical, 8)
                                            .foregroundColor(.white)
                                            .background(Color(.systemBlue))
                                            .cornerRadius(12)
                                    }
                                }
                            }
                            Spacer()
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                }
            )
            .sheet(isPresented: $showVoteScreenForNotVoted) {
                VoteScreen(isPresented: $showVoteScreenForNotVoted, navigationState: navigationState, questionId: notVotedQuestionId, onSubmit: {
                    // Reload the current question in-place when the vote is submitted
                    self.loadQuestion()
                })
            }
        } else {
            ZStack {
                Color(UIColor.systemBackground)
                    .edgesIgnoringSafeArea(.all)

                ScrollView {
                    mainContent
                }
                .scrollContentBackground(.hidden)
                .edgesIgnoringSafeArea(.horizontal)
                .onAppear {
                    loadQuestion()
                }
                .onChange(of: questionId) { _, newValue in
                    // Only reload when a non-nil questionId is provided. If the
                    // parameter becomes nil (for example after navigationState
                    // is cleared) we should not reload because that would fall
                    // back to fetching the last question and overwrite the
                    // currently-displayed question.
                    if newValue != nil {
                        loadQuestion()
                    }
                }
                .onChange(of: navigationState.votedQuestionId) { _, newValue in
                    // Only reload when a new votedQuestionId is set; ignore when it's
                    // cleared to avoid fetching the last question and overwriting
                    // an explicitly-selected question.
                    if newValue != nil {
                        loadQuestion()
                    }
                }
            }
            .navigationTitle("soru") // Empty title to make room for CategoryTag
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    if let question = question {
                        CategoryTag(categoryId: question.category)
                    }
                }
            }
            .sheet(isPresented: $showMyQuestions) {
                MyQuestionsScreen(onSelectQuestion: { questionId in
                    showMyQuestions = false
                    // Ensure the votedQuestionId is set before switching tabs so
                    // that HomeScreen knows to switch to the Questions tab when
                    // this sheet dismisses.
                    navigationState.votedQuestionId = questionId
                    navigationState.selectedTab = 1
                })
            }
            .sheet(isPresented: $showVoteScreenForNotVoted) {
                VoteScreen(isPresented: $showVoteScreenForNotVoted, navigationState: navigationState, questionId: notVotedQuestionId, onSubmit: {
                    // After voting, reload the current question
                    self.loadQuestion()
                })
            }
        }
    }

    private func loadQuestion() {
        self.loadErrorMessage = nil
        // Prefer navigationState.votedQuestionId (set when user selects a question
        // from MyQuestions or after voting). Fall back to the view's questionId
        // parameter if navigationState doesn't have an id, and finally request
        // the last question when neither is present.
        let idToLoad = navigationState.votedQuestionId ?? questionId

        if let id = idToLoad {
            ApiService.shared.getQuestion(id: id) { result in
                switch result {
                case .success(let question):
                    self.question = question
                    // If we loaded the question from the navigation state, clear it
                    // so it doesn't interfere with future navigation.
                    if navigationState.votedQuestionId == id {
                        navigationState.votedQuestionId = nil
                    }
                case .failure(let error):
                    if let apiError = error as? ApiError, apiError.code == "NOT_VOTED" {
                        // Show a localized message and offer to answer
                        self.loadErrorMessage = LocalizedStrings.Question.notVotedMessage
                        // also set errorMessage so the ProgressView stops showing
                        self.errorMessage = self.loadErrorMessage
                        // remember the id so VoteScreen can load the question via /question/{id}/forVote
                        self.notVotedQuestionId = id
                    } else {
                        self.loadErrorMessage = error.localizedDescription
                        self.errorMessage = error.localizedDescription
                    }
                }
            }
        } else {
            ApiService.shared.getLastQuestion() { result in
                switch result {
                case .success(let question):
                    self.question = question
                case .failure(let error):
                    if let apiError = error as? ApiError, apiError.code == "NOT_VOTED" {
                        self.loadErrorMessage = LocalizedStrings.Question.notVotedMessage
                        // also set errorMessage so the ProgressView stops showing
                        self.errorMessage = self.loadErrorMessage
                        // No id available here (loading last question) so don't set notVotedQuestionId
                        self.notVotedQuestionId = nil
                    } else {
                        self.loadErrorMessage = error.localizedDescription
                        self.errorMessage = error.localizedDescription
                    }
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

    private func choiceView(for choice: Choice, question: Question) -> some View {
        // Avoid division by zero when computing percentages/progress
        let totalVotes = max(question.votes ?? 0, 1)

        return VStack(spacing: 8) {
            if (choice.votes ?? 0) > 0 {
                ProgressView(value: (Double(choice.votes ?? 0) / Double(totalVotes)))
                    .progressViewStyle(LinearProgressViewStyle(tint: Color.black))
                    .frame(height: 8)
                    .cornerRadius(4)
                    .padding(.horizontal, 12)
                    .padding(.top, 12)
                    .padding(.bottom, 0)
            }
            HStack {
                Text(choice.text)
                    .font(.system(size: 14))
                    .foregroundColor(.primary)
                    .multilineTextAlignment(.leading)
                    .padding(.leading, 12)
                    .padding(.bottom, 12)
                    .padding(.top, 12)

                Spacer()
                if (choice.votes ?? 0) > 0 {
                    VStack(alignment: .trailing, spacing: 2) {
                        Text(String(format: LocalizedStrings.Question.votes, choice.votes ?? 0))
                            .font(.system(size: 11))
                            .foregroundColor(.secondary)
                        Text(String(format: "%.1f%%", (Double(choice.votes ?? 0) / Double(totalVotes)) * 100))
                            .font(.system(size: 11))
                            .foregroundColor(Color.black)
                    }
                    .frame(minWidth: 60, alignment: .trailing)
                    .padding(.trailing, 12)
                    .padding(.bottom, 12)
                }
            }
        }
        .frame(maxWidth: .infinity)
        .background(
            choice.votes == question.choices.map { $0.votes ?? 0 }.max() ?? 0 && (question.choices.map { $0.votes ?? 0 }.max() ?? 0) > 0
                ? Color(.systemGreen).opacity(0.7)
                : (question.choice == choice.id
                    ? Color(red: 1.0, green: 0.7, blue: 0.8).opacity(0.7)
                    : Color(.systemBackground))
        )
        .cornerRadius(12)
        .padding(.bottom, 4)
    }
}

#Preview {
    QuestionScreen(questionId: "sample-question-id", embeddedInTab: true)
        .environmentObject(NavigationState.shared)
}