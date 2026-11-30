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
        VStack(spacing: 0) {
            if embeddedInTab {
                ElekScreenHeader(title: LocalizedStrings.Home.questionTab, accent: ElekColor.blue)
            }
            contentBody
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.vertical, ElekSpacing.md)
        }
        .animation(.easeInOut, value: question)
    }

    private var contentBody: some View {
        VStack(spacing: ElekSpacing.lg) {
            if let question = question {
                creatorCard(for: question)
                questionHeadline(for: question)
                choicesList(for: question)
                reactionRow(for: question)
                statsBlock(for: question)
            } else if errorMessage == nil {
                ProgressView()
                    .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
                    .scaleEffect(1.5)
                    .padding(ElekSpacing.xxl)
            }
            Spacer()
        }
    }

    /// Who asked: avatar with the brand ring, name and a chevron on a blue mist row.
    @ViewBuilder
    private func creatorCard(for question: Question) -> some View {
        if let creatorId = question.createdBy, let creatorName = question.createdByName {
            NavigationLink(destination: ProfileView(userId: creatorId)) {
                HStack(spacing: ElekSpacing.md) {
                    ProfileImageView(imageUrl: question.createdByProfileImage, size: 40, ring: true)

                    VStack(alignment: .leading, spacing: 2) {
                        Text("Sorulayan")
                            .font(.elekMonoSmall)
                            .foregroundColor(ElekColor.inkSoft)
                        Text(creatorName)
                            .font(.elekBody)
                            .fontWeight(.semibold)
                            .foregroundColor(ElekColor.ink)
                            .lineLimit(1)
                    }

                    Spacer()
                    Image(systemName: "chevron.right")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundColor(ElekColor.inkFaint)
                }
                .padding(.horizontal, ElekSpacing.md)
                .padding(.vertical, ElekSpacing.md)
                .background(
                    RoundedRectangle(cornerRadius: ElekRadius.card)
                        .fill(ElekColor.blueMist)
                )
            }
        }
    }

    private func questionHeadline(for question: Question) -> some View {
        Text(question.text)
            .font(.elekHeadline)
            .foregroundColor(ElekColor.ink)
            .frame(maxWidth: .infinity, alignment: .center)
            .multilineTextAlignment(.center)
            .lineSpacing(4)
    }

    /// Choices sorted by votes; a choice with votes links to its voters.
    private func choicesList(for question: Question) -> some View {
        VStack(spacing: ElekSpacing.md) {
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
    }

    /// Reactions: pink for mis, blue for pis, mint for following.
    private func reactionRow(for question: Question) -> some View {
        HStack(spacing: ElekSpacing.md) {
            reactionButton(
                imageName: "fire",
                title: LocalizedStrings.Question.mis,
                count: question.likes ?? 0,
                tone: question.reaction == "like" ? ElekColor.pink : ElekColor.surfaceMuted,
                action: likeQuestion
            )
            reactionButton(
                imageName: "poop",
                title: LocalizedStrings.Question.pis,
                count: question.dislikes ?? 0,
                tone: question.reaction == "dislike" ? ElekColor.blue : ElekColor.surfaceMuted,
                action: dislikeQuestion
            )
            reactionButton(
                imageName: "footsteps",
                title: question.isFollowing ?? false ? LocalizedStrings.Common.unfollow : LocalizedStrings.Profile.follow,
                count: nil,
                tone: question.isFollowing ?? false ? ElekColor.pinkSoft : ElekColor.mint,
                action: toggleFollow
            )
        }
        .padding(.vertical, ElekSpacing.xs)
    }

    private func reactionButton(
        imageName: String,
        title: String,
        count: Int?,
        tone: Color,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: ElekSpacing.xs) {
                Image(imageName)
                    .renderingMode(.template)
                    .resizable()
                    .frame(width: 18, height: 18)
                    .foregroundColor(ElekColor.ink)
                Text(title)
                    .font(.elekButton)
                    .foregroundColor(ElekColor.ink)
                if let count, count > 0 {
                    Text("\(count)")
                        .font(.elekCaption)
                        .fontWeight(.bold)
                        .foregroundColor(ElekColor.ink)
                        .padding(.horizontal, ElekSpacing.xs)
                        .padding(.vertical, 2)
                        .background(Capsule().fill(ElekColor.surface.opacity(0.7)))
                }
            }
            .padding(.horizontal, ElekSpacing.md)
            .padding(.vertical, ElekSpacing.sm)
            .background(Capsule().fill(tone))
        }
    }

    /// Vote, skip and comment counters plus the comments action (secondary blue).
    private func statsBlock(for question: Question) -> some View {
        VStack(spacing: ElekSpacing.lg) {
            HStack(spacing: ElekSpacing.md) {
                statTile(value: question.votes ?? 0, label: "Votes", tone: ElekColor.pinkMist)
                statTile(value: question.skips ?? 0, label: "Skips", tone: ElekColor.blueMist)
                statTile(value: question.comments ?? 0, label: "Comments", tone: ElekColor.lilacMist)
            }

            NavigationLink(destination: CommentsScreen(type: "question", parent: question.id, openedFromQuestionScreen: true)) {
                HStack(spacing: ElekSpacing.sm) {
                    Image(systemName: "text.bubble.fill")
                        .font(.system(size: 16))
                    Text("Comments")
                        .font(.elekButton)
                }
                .foregroundColor(ElekColor.ink)
                .frame(maxWidth: .infinity)
                .padding(.vertical, ElekSpacing.md)
                .background(ElekColor.blue)
                .cornerRadius(ElekRadius.button)
                .shadow(color: ElekColor.blue.elekShadow.opacity(0.7), radius: 0, x: 0, y: 2)
            }
        }
        .padding(.top, ElekSpacing.sm)
    }

    private func statTile(value: Int, label: String, tone: Color) -> some View {
        VStack(spacing: ElekSpacing.xs) {
            Text("\(value)")
                .font(.elekHeadline)
                .foregroundColor(ElekColor.ink)
            Text(label)
                .font(.elekMonoSmall)
                .foregroundColor(ElekColor.inkSoft)
                .textCase(.uppercase)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, ElekSpacing.lg)
        .background(
            RoundedRectangle(cornerRadius: ElekRadius.card)
                .fill(tone)
        )
    }

    var body: some View {
        if embeddedInTab {
            NavigationView {
                ZStack {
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
                .elekCanvas()
                .navigationBarHidden(false)
                .toolbar {
                    ToolbarItem(placement: .principal) {
                        if let question = question {
                            CategoryTag(categoryId: question.category)
                        }
                    }
                    ToolbarItem(placement: .navigationBarTrailing) {
                        // History button moved to the right of toolbar
                        if navigationState.selectedTab == .question {
                            Button(action: {
                                self.showMyQuestions = true
                            }) {
                                Image(systemName: "clock")
                                    .font(.title2)
                                    .foregroundColor(ElekColor.pinkDeep)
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
                    navigationState.selectedTab = .question
                })
            }
            .overlay(
                Group {
                    if let msg = loadErrorMessage {
                        VStack {
                            Spacer()
                            VStack(spacing: ElekSpacing.lg) {
                                Image(systemName: "wind")
                                    .resizable()
                                    .scaledToFit()
                                    .frame(width: 80, height: 80)
                                    .foregroundColor(ElekColor.inkFaint)
                                Text(msg)
                                    .font(.elekHeadline)
                                    .foregroundColor(ElekColor.inkSoft)
                                    .multilineTextAlignment(.center)
                                    .padding(.horizontal, ElekSpacing.xxl)
                                if let id = notVotedQuestionId {
                                    Button(action: {
                                        self.showVoteScreenForNotVoted = true
                                    }) {
                                        Text(LocalizedStrings.Question.answerButton)
                                            .font(.elekButton)
                                            .foregroundColor(ElekColor.ink)
                                            .padding(.horizontal, ElekSpacing.xxl)
                                            .padding(.vertical, ElekSpacing.md)
                                            .background(ElekColor.pink)
                                            .cornerRadius(ElekRadius.button)
                                            .shadow(color: ElekColor.pink.elekShadow.opacity(0.7), radius: 0, x: 0, y: 2)
                                    }
                                }
                            }
                            .padding(ElekSpacing.xxl)
                            .background(
                                RoundedRectangle(cornerRadius: ElekRadius.sheet)
                                    .fill(ElekColor.surface)
                                    .shadow(color: ElekColor.surface.elekShadow.opacity(0.5), radius: 16, x: 0, y: 8)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: ElekRadius.sheet)
                                    .stroke(ElekColor.hairline, lineWidth: 1)
                            )
                            .padding(.horizontal, ElekSpacing.xl)
                            Spacer()
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(ElekColor.canvasMid.opacity(0.95))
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
            .elekCanvas()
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
                    navigationState.selectedTab = .question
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
        loadErrorMessage = nil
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
                case let .success(question):
                    self.question = question
                    // Persist this question in the display state for later retrieval
                    self.displayState.setDisplayedQuestion(id: id, question: question)
                    // If we loaded the question from the navigation state, clear it
                    // so it doesn't interfere with future navigation.
                    if navigationState.votedQuestionId == id {
                        navigationState.votedQuestionId = nil
                    }
                case let .failure(error):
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
            ApiService.shared.getLastQuestion { result in
                switch result {
                case let .success(question):
                    self.question = question
                    // Persist this question in the display state for later retrieval
                    self.displayState.setDisplayedQuestion(id: question.id, question: question)
                case let .failure(error):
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
                case let .failure(error):
                    self.errorMessage = error.localizedDescription
                }
            }
        } else {
            ApiService.shared.follow(type: "question", parentId: question.id) { result in
                switch result {
                case .success:
                    question.isFollowing = true
                    self.question = question
                case let .failure(error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    private func likeQuestion() {
        guard let question = question else { return }
        ApiService.shared.createReaction(type: "question", parent: question.id, reaction: "like") { result in
            switch result {
            case let .success(response):
                if let response = response {
                    self.question?.likes = response.likes
                    self.question?.dislikes = response.dislikes
                    self.question?.reaction = "like"
                }
            case let .failure(error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func dislikeQuestion() {
        guard let question = question else { return }
        ApiService.shared.createReaction(type: "question", parent: question.id, reaction: "dislike") { result in
            switch result {
            case let .success(response):
                if let response = response {
                    self.question?.likes = response.likes
                    self.question?.dislikes = response.dislikes
                    self.question?.reaction = "dislike"
                }
            case let .failure(error):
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
                    .font(.elekBody)
                    .fontWeight(isWinning ? .semibold : .regular)
                    .foregroundColor(ElekColor.ink)
                    .multilineTextAlignment(.leading)
                    .lineSpacing(2)
                    .padding(.vertical, 2)

                Spacer()

                if (choice.votes ?? 0) > 0 {
                    VStack(alignment: .trailing, spacing: 4) {
                        Text(String(format: "%.1f%%", percentage))
                            .font(.elekButton)
                            .foregroundColor(isWinning ? ElekColor.mintDeep : ElekColor.ink)
                        Text(String(format: LocalizedStrings.Question.votes, choice.votes ?? 0))
                            .font(.elekMonoSmall)
                            .foregroundColor(ElekColor.inkSoft)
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
                            .fill(ElekColor.hairline)
                            .frame(height: 6)

                        // Progress bar with gradient
                        RoundedRectangle(cornerRadius: 2)
                            .fill(isWinning ? ElekColor.mint : ElekColor.blue)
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
            RoundedRectangle(cornerRadius: ElekRadius.card)
                .fill(
                    isWinning
                        ? ElekColor.mintMist
                        : (isUserChoice
                            ? ElekColor.pinkMist
                            : ElekColor.surface)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: ElekRadius.card)
                        .stroke(
                            isWinning
                                ? ElekColor.mint
                                : (isUserChoice
                                    ? ElekColor.pink
                                    : ElekColor.hairline),
                            lineWidth: isWinning || isUserChoice ? 2 : 1
                        )
                )
        )
    }
}

#Preview {
    QuestionScreen(questionId: "sample-question-id", embeddedInTab: true)
        .environmentObject(NavigationState.shared)
}
