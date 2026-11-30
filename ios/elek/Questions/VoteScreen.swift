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
                VStack(spacing: 0) {
                    ElekScreenHeader(title: LocalizedStrings.Common.vote, accent: ElekColor.blue)

                    ScrollView {
                        VStack(spacing: ElekSpacing.lg) {
                            if isLoading {
                                ProgressView()
                                    .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
                                    .scaleEffect(1.5)
                                    .padding(ElekSpacing.xxl)
                            } else if let badgeErrorData = badgeErrorData {
                                BadgeErrorView(mustHave: badgeErrorData.mustHave, mustNotHave: badgeErrorData.mustNotHave)
                            } else if let errorMessage = errorMessage {
                                Text(errorMessage)
                                    .font(.elekBody)
                                    .foregroundColor(ElekColor.error)
                            } else if let question = question {
                                // The category of the question being answered.
                                CategoryTag(categoryId: question.category)
                                    .frame(maxWidth: .infinity, alignment: .leading)

                                // Question text
                                Text(question.text)
                                    .font(.elekTitle)
                                    .tracking(-0.5)
                                    .foregroundColor(ElekColor.ink)
                                    .lineSpacing(4)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .multilineTextAlignment(.leading)
                                    .fixedSize(horizontal: false, vertical: true)

                                // Choices
                                VStack(spacing: ElekSpacing.sm) {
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
                        .padding(.horizontal, ElekSpacing.lg)
                        .padding(.bottom, ElekSpacing.lg)
                    }
                    .edgesIgnoringSafeArea(.horizontal)
                }
                .onAppear {
                    if let questionId = questionId {
                        loadQuestionForVote(id: questionId)
                    } else {
                        loadNextQuestion()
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
            // Sheet: the header owns the title, no navigation bar.
            .navigationBarHidden(true)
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
        let isSelected = selectedChoiceId == choice.id
        return Button(action: {
            self.selectedChoiceId = choice.id
        }) {
            HStack(spacing: ElekSpacing.md) {
                Text(choice.text)
                    .font(.elekRowTitle)
                    .foregroundColor(ElekColor.ink)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)

                Spacer(minLength: ElekSpacing.sm)

                // Numbered circle
                Image(systemName: isSelected ? "\(index + 1).circle.fill" : "\(index + 1).circle")
                    .font(.system(size: 22, weight: .medium))
                    .foregroundColor(isSelected ? ElekColor.pinkDeep : ElekColor.inkFaint)
            }
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.vertical, ElekSpacing.md)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                RoundedRectangle(cornerRadius: ElekRadius.button)
                    .fill(isSelected ? ElekColor.pinkMist : ElekColor.surface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: ElekRadius.button)
                    .stroke(isSelected ? ElekColor.pink : ElekColor.hairline, lineWidth: 1)
            )
        }
        .buttonStyle(PlainButtonStyle())
    }
}

struct VoteChoicesGridView: View {
    let choices: [Choice]
    @Binding var selectedChoiceId: String?

    var body: some View {
        // Precompute chunked choices to help type-checker
        let enumeratedChoices = Array(choices.enumerated())
        let chunkedChoices = enumeratedChoices.chunked(into: 4)

        VStack(spacing: ElekSpacing.sm) {
            ForEach(chunkedChoices.indices, id: \.self) { rowIndex in
                let row = chunkedChoices[rowIndex]
                HStack(spacing: ElekSpacing.sm) {
                    ForEach(row, id: \.element.id) { index, choice in
                        Button(action: {
                            self.selectedChoiceId = choice.id
                        }) {
                            Text("\(index + 1)")
                                .font(.elekButton)
                                .foregroundColor(ElekColor.ink)
                                .frame(width: 44, height: 44)
                                .background(
                                    RoundedRectangle(cornerRadius: ElekRadius.button)
                                        .fill(self.selectedChoiceId == choice.id ? ElekColor.pink : ElekColor.blueSoft)
                                )
                        }
                        .buttonStyle(PlainButtonStyle())
                    }
                }
            }
        }
        .padding(.vertical, ElekSpacing.sm)
    }
}

struct VoteActionsView: View {
    let skipAction: () -> Void
    let submitAction: () -> Void
    let submitDisabled: Bool
    var body: some View {
        HStack(spacing: ElekSpacing.md) {
            Button(action: skipAction) {
                Text(LocalizedStrings.Vote.skip)
                    .font(.elekButton)
                    .foregroundColor(ElekColor.ink)
                    .padding(.horizontal, ElekSpacing.xl)
                    .padding(.vertical, ElekSpacing.md)
                    .background(
                        RoundedRectangle(cornerRadius: ElekRadius.button)
                            .fill(ElekColor.blueSoft)
                    )
            }
            .buttonStyle(PlainButtonStyle())

            Spacer(minLength: 0)

            Button(action: submitAction) {
                Text(LocalizedStrings.Common.submit)
                    .font(.elekButton)
                    .foregroundColor(submitDisabled ? ElekColor.inkFaint : ElekColor.ink)
                    .padding(.horizontal, ElekSpacing.xl)
                    .padding(.vertical, ElekSpacing.md)
                    .background(
                        RoundedRectangle(cornerRadius: ElekRadius.button)
                            .fill(submitDisabled ? ElekColor.surfaceMuted : ElekColor.pink)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: ElekRadius.button)
                            .stroke(submitDisabled ? ElekColor.hairline : Color.clear, lineWidth: 1)
                    )
            }
            .buttonStyle(PlainButtonStyle())
            .disabled(submitDisabled)
        }
        .padding(.vertical, ElekSpacing.sm)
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
