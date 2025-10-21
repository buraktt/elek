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
    @StateObject private var displayState = QuestionDisplayState.shared

    let embeddedInTab: Bool

    private var mainContent: some View {
        VStack(spacing: 20) {
            if let question = question {
                // Creator info section
                if let creatorId = question.createdBy, let creatorName = question.createdByName {
                    HStack(spacing: 12) {
                        NavigationLink(destination: ProfileView(userId: creatorId)) {
                            HStack(spacing: 12) {
                                // Profile image
                                if let imageUrl = question.createdByProfileImage, !imageUrl.isEmpty {
                                    AsyncImage(url: URL(string: imageUrl)) { image in
                                        image
                                            .resizable()
                                            .scaledToFill()
                                    } placeholder: {
                                        Color(.systemGray4)
                                    }
                                    .frame(width: 40, height: 40)
                                    .clipShape(Circle())
                                } else {
                                    Circle()
                                        .fill(Color(.systemGray4))
                                        .frame(width: 40, height: 40)
                                        .overlay(
                                            Image(systemName: "person.fill")
                                                .font(.system(size: 18))
                                                .foregroundColor(.gray)
                                        )
                                }
                                
                                // Name
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("Sorulayan")
                                        .font(.system(size: 11, weight: .medium))
                                        .foregroundColor(.secondary)
                                    Text(creatorName)
                                        .font(.system(size: 15, weight: .semibold))
                                        .foregroundColor(.primary)
                                        .lineLimit(1)
                                }
                                
                                Spacer()
                                Image(systemName: "chevron.right")
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(.secondary)
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 10)
                            .background(
                                RoundedRectangle(cornerRadius: 12)
                                    .fill(Color(.secondarySystemBackground))
                            )
                        }
                    }
                    .padding(.top, 4)
                }
                
                // Question text with better spacing
                Text(question.text)
                    .font(.system(size: 24, weight: .bold))
                    .padding(.top, 8)
                    .padding(.horizontal, 4)
                    .frame(maxWidth: .infinity, alignment: .center)
                    .multilineTextAlignment(.center)
                    .lineSpacing(4)
                
                // Choices section with improved spacing
                VStack(spacing: 12) {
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
                .padding(.top, 8)

                // Reaction buttons with modern design
                HStack(spacing: 12) {
                    Button(action: likeQuestion) {
                        HStack(spacing: 6) {
                            Image("fire")
                                .renderingMode(.template)
                                .resizable()
                                .frame(width: 18, height: 18)
                                .foregroundColor(.white)
                            Text(LocalizedStrings.Question.mis)
                                .font(.system(size: 15, weight: .semibold))
                            if (question.likes ?? 0) > 0 {
                                Text("\(question.likes ?? 0)")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundColor(.white)
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(Color.white.opacity(0.3))
                                    .clipShape(Capsule())
                            }
                        }
                        .padding(.horizontal, 16)
                        .padding(.vertical, 10)
                        .foregroundColor(.white)
                        .background(question.reaction == "like" ? Color.orange : Color(.systemGray4))
                        .cornerRadius(20)
                        .shadow(color: Color.gray.opacity(0.2), radius: 4, x: 0, y: 2)
                    }
                    
                    Button(action: dislikeQuestion) {
                        HStack(spacing: 6) {
                            Image("poop")
                                .renderingMode(.template)
                                .resizable()
                                .frame(width: 18, height: 18)
                                .foregroundColor(.white)
                            Text(LocalizedStrings.Question.pis)
                                .font(.system(size: 15, weight: .semibold))
                            if (question.dislikes ?? 0) > 0 {
                                Text("\(question.dislikes ?? 0)")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundColor(.white)
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(Color.white.opacity(0.3))
                                    .clipShape(Capsule())
                            }
                        }
                        .padding(.horizontal, 16)
                        .padding(.vertical, 10)
                        .foregroundColor(.white)
                        .background(question.reaction == "dislike" ? Color.blue : Color(.systemGray4))
                        .cornerRadius(20)
                        .shadow(color: Color.gray.opacity(0.2), radius: 4, x: 0, y: 2)
                    }
                    
                    Button(action: { toggleFollow() }) {
                        HStack(spacing: 6) {
                            Image("footsteps")
                                .renderingMode(.template)
                                .resizable()
                                .frame(width: 18, height: 18)
                                .foregroundColor(.white)
                            Text(question.isFollowing ?? false ? LocalizedStrings.Common.unfollow : LocalizedStrings.Profile.follow)
                                .font(.system(size: 15, weight: .semibold))
                        }
                        .padding(.horizontal, 16)
                        .padding(.vertical, 10)
                        .foregroundColor(.white)
                        .background(question.isFollowing ?? false ? Color.red : Color.blue)
                        .cornerRadius(20)
                        .shadow(color: Color.gray.opacity(0.2), radius: 4, x: 0, y: 2)
                    }
                }
                .padding(.vertical, 4)

                // Stats cards with improved design
                VStack(spacing: 16) {
                    HStack(spacing: 12) {
                        VStack(spacing: 6) {
                            Text("\(question.votes ?? 0)")
                                .font(.system(size: 24, weight: .bold))
                                .foregroundColor(.primary)
                            Text("Votes")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundColor(.secondary)
                                .textCase(.uppercase)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .background(
                            RoundedRectangle(cornerRadius: 16)
                                .fill(Color(.secondarySystemBackground))
                                .shadow(color: Color.black.opacity(0.05), radius: 8, x: 0, y: 2)
                        )
                        
                        VStack(spacing: 6) {
                            Text("\(question.skips ?? 0)")
                                .font(.system(size: 24, weight: .bold))
                                .foregroundColor(.primary)
                            Text("Skips")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundColor(.secondary)
                                .textCase(.uppercase)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .background(
                            RoundedRectangle(cornerRadius: 16)
                                .fill(Color(.secondarySystemBackground))
                                .shadow(color: Color.black.opacity(0.05), radius: 8, x: 0, y: 2)
                        )
                        
                        VStack(spacing: 6) {
                            Text("\(question.comments ?? 0)")
                                .font(.system(size: 24, weight: .bold))
                                .foregroundColor(.primary)
                            Text("Comments")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundColor(.secondary)
                                .textCase(.uppercase)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .background(
                            RoundedRectangle(cornerRadius: 16)
                                .fill(Color(.secondarySystemBackground))
                                .shadow(color: Color.black.opacity(0.05), radius: 8, x: 0, y: 2)
                        )
                    }
                    
                    // Comments button with better styling
                    NavigationLink(destination: CommentsScreen(type: "question", parent: question.id, openedFromQuestionScreen: true)) {
                        HStack(spacing: 8) {
                            Image(systemName: "text.bubble.fill")
                                .font(.system(size: 16))
                            Text("Comments")
                                .font(.system(size: 16, weight: .semibold))
                        }
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(Color.blue)
                        .cornerRadius(16)
                        .shadow(color: Color.blue.opacity(0.3), radius: 8, x: 0, y: 4)
                    }
                }
                .padding(.horizontal, 4)
                .padding(.top, 8)
            } else if errorMessage == nil {
                ProgressView()
                    .progressViewStyle(CircularProgressViewStyle(tint: Color(.systemBlue)))
                    .scaleEffect(1.5)
                    .padding(32)
            }
            Spacer()
        }
        .animation(.easeInOut, value: question)
        .padding(.horizontal, 20)
        .padding(.vertical, 12)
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
                            VStack(spacing: 20) {
                                Image(systemName: "wind")
                                    .resizable()
                                    .scaledToFit()
                                    .frame(width: 80, height: 80)
                                    .foregroundColor(Color(.systemGray3))
                                Text(msg)
                                    .font(.system(size: 18, weight: .medium))
                                    .foregroundColor(.secondary)
                                    .multilineTextAlignment(.center)
                                    .padding(.horizontal, 32)
                                if let id = notVotedQuestionId {
                                    Button(action: {
                                        self.showVoteScreenForNotVoted = true
                                    }) {
                                        Text(LocalizedStrings.Question.answerButton)
                                            .font(.system(size: 16, weight: .semibold))
                                            .foregroundColor(.white)
                                            .padding(.horizontal, 32)
                                            .padding(.vertical, 14)
                                            .background(Color.blue)
                                            .cornerRadius(16)
                                            .shadow(color: Color.blue.opacity(0.3), radius: 8, x: 0, y: 4)
                                    }
                                }
                            }
                            .padding(32)
                            .background(
                                RoundedRectangle(cornerRadius: 24)
                                    .fill(Color(.secondarySystemBackground))
                                    .shadow(color: Color.black.opacity(0.1), radius: 20, x: 0, y: 10)
                            )
                            .padding(.horizontal, 24)
                            Spacer()
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(Color(.systemBackground).opacity(0.95))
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
        // parameter if navigationState doesn't have an id, then fall back to the
        // displayState's previously displayed question to preserve the question
        // when returning from nested screens (like Comments). Finally, request
        // the last question when none of these are present.
        let idToLoad = navigationState.votedQuestionId ?? questionId ?? displayState.displayedQuestionId

        if let id = idToLoad {
            ApiService.shared.getQuestion(id: id) { result in
                switch result {
                case .success(let question):
                    self.question = question
                    // Persist this question in the display state for later retrieval
                    self.displayState.setDisplayedQuestion(id: id, question: question)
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
                    // Persist this question in the display state for later retrieval
                    self.displayState.setDisplayedQuestion(id: question.id, question: question)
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
        let percentage = (Double(choice.votes ?? 0) / Double(totalVotes)) * 100
        let isWinning = choice.votes == question.choices.map { $0.votes ?? 0 }.max() ?? 0 && (question.choices.map { $0.votes ?? 0 }.max() ?? 0) > 0
        let isUserChoice = question.choice == choice.id

        return VStack(spacing: 0) {
            HStack(alignment: .center, spacing: 12) {
                Text(choice.text)
                    .font(.system(size: 16, weight: isWinning ? .semibold : .regular))
                    .foregroundColor(.primary)
                    .multilineTextAlignment(.leading)
                    .lineSpacing(2)
                    .padding(.vertical, 2)

                Spacer()
                
                if (choice.votes ?? 0) > 0 {
                    VStack(alignment: .trailing, spacing: 4) {
                        Text(String(format: "%.1f%%", percentage))
                            .font(.system(size: 16, weight: .bold))
                            .foregroundColor(isWinning ? Color.green : .primary)
                        Text(String(format: LocalizedStrings.Question.votes, choice.votes ?? 0))
                            .font(.system(size: 11, weight: .medium))
                            .foregroundColor(.secondary)
                    }
                    .frame(minWidth: 65, alignment: .trailing)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
            
            if (choice.votes ?? 0) > 0 {
                GeometryReader { geometry in
                    ZStack(alignment: .leading) {
                        // Background bar
                        RoundedRectangle(cornerRadius: 2)
                            .fill(Color.gray.opacity(0.15))
                            .frame(height: 6)
                        
                        // Progress bar with gradient
                        RoundedRectangle(cornerRadius: 2)
                            .fill(isWinning ? Color.green : Color.blue)
                            .frame(width: geometry.size.width * CGFloat(percentage / 100.0), height: 6)
                            .animation(.easeInOut(duration: 0.5), value: percentage)
                    }
                }
                .frame(height: 6)
                .padding(.horizontal, 16)
                .padding(.bottom, 12)
            }
        }
        .frame(maxWidth: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 16)
                .fill(
                    isWinning 
                        ? Color.green.opacity(0.12)
                        : (isUserChoice 
                            ? Color.pink.opacity(0.12)
                            : Color(.secondarySystemBackground))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 16)
                        .stroke(
                            isWinning 
                                ? Color.green.opacity(0.4)
                                : (isUserChoice 
                                    ? Color.pink.opacity(0.4)
                                    : Color.clear),
                            lineWidth: 2
                        )
                )
        )
        .shadow(color: Color.black.opacity(0.05), radius: 4, x: 0, y: 2)
    }
}

#Preview {
    QuestionScreen(questionId: "sample-question-id", embeddedInTab: true)
        .environmentObject(NavigationState.shared)
}