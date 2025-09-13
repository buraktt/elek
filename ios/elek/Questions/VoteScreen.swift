import SwiftUI

struct VoteScreen: View {
    @Binding var isPresented: Bool
    @State private var question: Question?
    @State private var selectedChoiceId: String?
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var badgeErrorData: BadgeErrorData?
    @ObservedObject var navigationState: NavigationState
    // Optional question id to load a specific question for voting
    var questionId: String? = nil
    // Optional callback invoked when a vote is successfully submitted.
    // If provided, VoteScreen will call this instead of switching tabs.
    var onSubmit: (() -> Void)? = nil

    var body: some View {
        NavigationView {
            ZStack(alignment: .bottom) {
                ScrollView {
                    VStack(spacing: 16) {
                        if isLoading {
                            ProgressView()
                                .progressViewStyle(CircularProgressViewStyle(tint: Color(.systemBlue)))
                                .scaleEffect(1.5)
                                .padding(32)
                        } else if let badgeErrorData = badgeErrorData {
                            BadgeErrorView(mustHave: badgeErrorData.mustHave, mustNotHave: badgeErrorData.mustNotHave)
                        } else if let errorMessage = errorMessage {
                            Text(errorMessage)
                                .foregroundColor(.red)
                        } else if let question = question {
                            // Question text
                            Text(question.text)
                                .font(.system(size: 20, weight: .semibold))
                                .padding(.bottom, 8)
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
                if question != nil && !question!.choices.isEmpty {
                    VStack(spacing: 0) {
                        Spacer()
                        VoteChoicesGridView(choices: question!.choices, selectedChoiceId: $selectedChoiceId)
                            .padding(.horizontal)
                            .padding(.bottom, 8)
                            .background(
                                Color(.systemBackground)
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
                            Color(.systemBackground)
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
                        Color(.systemBackground)
                            .edgesIgnoringSafeArea(.bottom)
                    )
                }
            }
        }
    }

    private func loadNextQuestion() {
        isLoading = true
        errorMessage = nil
        selectedChoiceId = nil

        ApiService.shared.getNextQuestion { result in
            isLoading = false
            switch result {
            case .success(let question):
                self.question = question
            case .failure(let error):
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
            case .success(let question):
                self.question = question
            case .failure(let error):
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
                    self.navigationState.selectedTab = 1
                    self.isPresented = false
                }
            case .failure(let error):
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
                    .font(.system(size: 14))
                    .foregroundColor(.primary)
                    .multilineTextAlignment(.leading)
                    .padding(.leading, 12)
                    .padding(.vertical, 12)
                
                Spacer()
                
                // Numbered circle
                if selectedChoiceId == choice.id {
                    Image(systemName: "\(index + 1).circle.fill")
                        .font(.system(size: 20))
                        .foregroundColor(.blue)
                        .padding(.trailing, 12)
                } else {
                    Image(systemName: "\(index + 1).circle")
                        .font(.system(size: 20))
                        .foregroundColor(.blue)
                        .padding(.trailing, 12)
                }
            }
        }
        .frame(maxWidth: .infinity)
        .background(
            selectedChoiceId == choice.id
                ? Color(red: 1.0, green: 0.7, blue: 0.8).opacity(0.7)
                : Color(.secondarySystemBackground)
        )
        .cornerRadius(12)
        .padding(.bottom, 4)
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
                                    .fill(self.selectedChoiceId == choice.id ? Color.blue : Color.gray.opacity(0.2))
                                    .frame(width: 50, height: 50)
                                
                                Text("\(index + 1)")
                                    .font(.system(size: 18, weight: .semibold))
                                    .foregroundColor(self.selectedChoiceId == choice.id ? .white : .primary)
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
                HStack(spacing: 6) {
                    Text(LocalizedStrings.Vote.skip)
                        .font(.system(size: 16))
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .foregroundColor(.white)
                .background(Color(.systemGray))
                .cornerRadius(16)
                .shadow(color: Color.gray.opacity(0.3), radius: 0, x: 0, y: 2)
            }
            
            Spacer(minLength: 0)
            
            Button(action: submitAction) {
                HStack(spacing: 6) {
                    Text(LocalizedStrings.Common.submit)
                        .font(.system(size: 16))
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .foregroundColor(.white)
                .background(submitDisabled ? Color(.systemGray) : Color(.systemBlue))
                .cornerRadius(16)
                .shadow(color: Color.gray.opacity(0.3), radius: 0, x: 0, y: 2)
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
