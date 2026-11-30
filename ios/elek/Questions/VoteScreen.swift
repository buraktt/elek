import SwiftUI

struct VoteScreen: View {
    @Binding var isPresented: Bool
    @State private var question: Question?
    @State private var selectedChoiceId: String?
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var badgeErrorData: BadgeErrorData?
    @ObservedObject var navigationState: NavigationState
    /// Optional question id to load a specific question for voting
    var questionId: String? = nil
    /// Optional callback invoked when a vote is successfully submitted.
    /// If provided, VoteScreen will call this instead of switching tabs.
    var onSubmit: (() -> Void)? = nil

    var body: some View {
        NavigationView {
            ZStack(alignment: .bottom) {
                ScrollView {
                    VStack(spacing: 16) {
                        if isLoading {
                            ProgressView()
                                .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
                                .scaleEffect(1.5)
                                .padding(32)
                        } else if let badgeErrorData = badgeErrorData {
                            BadgeErrorView(mustHave: badgeErrorData.mustHave, mustNotHave: badgeErrorData.mustNotHave)
                        } else if let errorMessage = errorMessage {
                            Text(errorMessage)
                                .font(.elekBody)
                                .foregroundColor(ElekColor.error)
                        } else if let question = question {
                            // Question text
                            Text(question.text)
                                .font(.elekHeadline)
                                .foregroundColor(ElekColor.ink)
                                .padding(.bottom, ElekSpacing.sm)
                                .frame(maxWidth: .infinity, alignment: .center)
                                .multilineTextAlignment(.center)

                            // Choices
                            VStack {
                                ForEach(Array(question.choices.enumerated()), id: \.element.id) { index, choice in
                                    choiceView(for: choice, at: index)
                                }
                            }

                            // Add bottom padding to account for overlaid buttons and grid
                            Spacer()
                                .frame(height: 200)
                        } else {
                            Text(LocalizedStrings.Vote.noQuestionAvailable)
                                .font(.elekBody)
                                .foregroundColor(ElekColor.inkSoft)
                        }
                    }
                    .padding()
                }
                .edgesIgnoringSafeArea(.horizontal)
                .onAppear {
                    if let questionId = questionId {
                        loadQuestionForVote(id: questionId)
                    } else {
                        loadNextQuestion()
                    }
                }
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .principal) {
                        if let question = question {
                            CategoryTag(categoryId: question.category)
                        }
                    }
                }

                // Grid view at bottom (above action buttons)
                if let question = question, !question.choices.isEmpty {
                    VStack(spacing: 0) {
                        Spacer()
                        VoteChoicesGridView(choices: question.choices, selectedChoiceId: $selectedChoiceId)
                            .padding(.horizontal)
                            .padding(.bottom, 8)
                            .background(
                                ElekColor.surface
                                    .edgesIgnoringSafeArea(.bottom)
                            )

                        // Action buttons at very bottom
                        VoteActionsView(
                            skipAction: loadNextQuestion,
                            submitAction: submitVote,
                            submitDisabled: selectedChoiceId == nil
                        )
                        .padding(.horizontal)
                        .padding(.bottom, 20)
                        .background(
                            ElekColor.surface
                                .edgesIgnoringSafeArea(.bottom)
                        )
                    }
                } else if question != nil {
                    // Action buttons only (when no choices)
                    VoteActionsView(
                        skipAction: loadNextQuestion,
                        submitAction: submitVote,
                        submitDisabled: selectedChoiceId == nil
                    )
                    .padding(.horizontal)
                    .padding(.bottom, 20)
                    .background(
                        ElekColor.surface
                            .edgesIgnoringSafeArea(.bottom)
                    )
                }
            }
            .elekCanvas()
        }
    }

    private func loadNextQuestion() {
        isLoading = true
        errorMessage = nil
        selectedChoiceId = nil

        ApiService.shared.getNextQuestion { result in
            isLoading = false
            switch result {
            case let .success(question):
                self.question = question
            case let .failure(error):
                if let apiError = error as? ApiError, apiError.code == "BADGE_NOT_SATISFIED" {
                    self.badgeErrorData = apiError.data
                } else {
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    private func loadQuestionForVote(id: String) {
        isLoading = true
        errorMessage = nil
        selectedChoiceId = nil

        ApiService.shared.getQuestionForVote(id: id) { result in
            isLoading = false
            switch result {
            case let .success(question):
                self.question = question
            case let .failure(error):
                if let apiError = error as? ApiError, apiError.code == "BADGE_NOT_SATISFIED" {
                    self.badgeErrorData = apiError.data
                } else {
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    private func submitVote() {
        guard let question = question, let choiceId = selectedChoiceId else { return }
        ApiService.shared.saveVote(questionId: question.id, choiceId: choiceId) { result in
            switch result {
            case .success:
                if let onSubmit = self.onSubmit {
                    onSubmit()
                    self.isPresented = false
                } else {
                    self.navigationState.votedQuestionId = question.id
                    self.navigationState.selectedTab = .question
                    self.isPresented = false
                }
            case let .failure(error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func choiceView(for choice: Choice, at index: Int) -> some View {
        Button(action: {
            self.selectedChoiceId = choice.id
        }) {
            HStack {
                Text(choice.text)
                    .font(.elekBody)
                    .foregroundColor(ElekColor.ink)
                    .multilineTextAlignment(.leading)
                    .padding(.leading, ElekSpacing.md)
                    .padding(.vertical, ElekSpacing.md)

                Spacer()

                // Numbered circle
                if selectedChoiceId == choice.id {
                    Image(systemName: "\(index + 1).circle.fill")
                        .font(.system(size: 20))
                        .foregroundColor(ElekColor.pinkDeep)
                        .padding(.trailing, ElekSpacing.md)
                } else {
                    Image(systemName: "\(index + 1).circle")
                        .font(.system(size: 20))
                        .foregroundColor(ElekColor.blueDeep)
                        .padding(.trailing, ElekSpacing.md)
                }
            }
        }
        .frame(maxWidth: .infinity)
        .background(
            selectedChoiceId == choice.id
                ? ElekColor.pinkMist
                : ElekColor.surface
        )
        .cornerRadius(ElekRadius.button)
        .overlay(
            RoundedRectangle(cornerRadius: ElekRadius.button)
                .stroke(selectedChoiceId == choice.id ? ElekColor.pink : ElekColor.hairline, lineWidth: 1)
        )
        .padding(.bottom, ElekSpacing.xs)
    }
}

struct VoteChoicesGridView: View {
    let choices: [Choice]
    @Binding var selectedChoiceId: String?

    var body: some View {
        // Precompute chunked choices to help type-checker
        let enumeratedChoices = Array(choices.enumerated())
        let chunkedChoices = enumeratedChoices.chunked(into: 4)

        VStack(spacing: 12) {
            ForEach(chunkedChoices.indices, id: \.self) { rowIndex in
                let row = chunkedChoices[rowIndex]
                HStack(spacing: 16) {
                    ForEach(row, id: \.element.id) { index, choice in
                        Button(action: {
                            self.selectedChoiceId = choice.id
                        }) {
                            ZStack {
                                Circle()
                                    .fill(self.selectedChoiceId == choice.id ? ElekColor.pink : ElekColor.blueSoft)
                                    .frame(width: 50, height: 50)

                                Text("\(index + 1)")
                                    .font(.elekButton)
                                    .foregroundColor(ElekColor.ink)
                            }
                        }
                    }
                }
            }
        }
        .padding(.vertical, 8)
    }
}

struct VoteActionsView: View {
    let skipAction: () -> Void
    let submitAction: () -> Void
    let submitDisabled: Bool
    var body: some View {
        HStack(spacing: 16) {
            Button(action: skipAction) {
                HStack(spacing: ElekSpacing.xs) {
                    Text(LocalizedStrings.Vote.skip)
                        .font(.elekButton)
                }
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.vertical, ElekSpacing.md)
                .foregroundColor(ElekColor.ink)
                .background(ElekColor.blue)
                .cornerRadius(ElekRadius.button)
                .shadow(color: ElekColor.blue.elekShadow.opacity(0.7), radius: 0, x: 0, y: 2)
            }

            Spacer(minLength: 0)

            Button(action: submitAction) {
                HStack(spacing: ElekSpacing.xs) {
                    Text(LocalizedStrings.Common.submit)
                        .font(.elekButton)
                }
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.vertical, ElekSpacing.md)
                .foregroundColor(submitDisabled ? ElekColor.inkFaint : ElekColor.ink)
                .background(submitDisabled ? ElekColor.hairline : ElekColor.pink)
                .cornerRadius(ElekRadius.button)
                .shadow(color: submitDisabled ? Color.clear : ElekColor.pink.elekShadow.opacity(0.7), radius: 0, x: 0, y: 2)
            }
            .disabled(submitDisabled)
        }
        .padding(.vertical, 8)
    }
}

struct VoteScreen_Previews: PreviewProvider {
    static var previews: some View {
        VoteScreen(isPresented: .constant(true), navigationState: NavigationState(), questionId: nil)
    }
}

extension Array {
    func chunked(into size: Int) -> [[Element]] {
        return stride(from: 0, to: count, by: size).map {
            Array(self[$0 ..< Swift.min($0 + size, count)])
        }
    }
}
