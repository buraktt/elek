import SwiftUI

struct VoteScreen: View {
    @Binding var isPresented: Bool
    @State private var question: Question?
    @State private var selectedChoiceId: String?
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var badgeErrorData: BadgeErrorData?
    @ObservedObject var navigationState: NavigationState

    var body: some View {
        VStack {
            if isLoading {
                ProgressView()
            } else if let badgeErrorData = badgeErrorData {
                NavigationView {
                    BadgeErrorView(mustHave: badgeErrorData.mustHave, mustNotHave: badgeErrorData.mustNotHave)
                }
            } else if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            } else if let question = question {
                VStack(alignment: .leading) {
                    CategoryTag(category: question.category).padding(.bottom, 8)
                    QuestionLabel(label: question.label).padding(.bottom, 16)
                    VoteChoicesListView(choices: question.choices, selectedChoiceId: $selectedChoiceId)
                        // .padding(.top, 8)

                    Spacer()

                    VoteChoicesGridView(choices: question.choices, selectedChoiceId: $selectedChoiceId)
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.bottom)

                    VoteActionsView(
                        skipAction: loadNextQuestion,
                        submitAction: submitVote,
                        submitDisabled: selectedChoiceId == nil
                    )
                    .padding(.horizontal)
                }
                .padding()
            } else {
                Text(LocalizedStrings.Vote.noQuestionAvailable)
            }
        }
        .onAppear(perform: loadNextQuestion)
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

    private func submitVote() {
        guard let question = question, let choiceId = selectedChoiceId else { return }
        ApiService.shared.saveVote(questionId: question.id, categoryId: question.category, choiceId: choiceId) { result in
            switch result {
            case .success:
                self.navigationState.votedQuestionId = question.id
                self.navigationState.selectedTab = 1
                self.isPresented = false
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }
}


struct VoteChoicesListView: View {
    let choices: [Choice]
    @Binding var selectedChoiceId: String?
    var body: some View {   
        // Precompute enumerated choices to help type-checker
        let enumeratedChoices = Array(choices.enumerated())
        ForEach(enumeratedChoices, id: \ .element.id) { index, choice in
            Button(action: {
                self.selectedChoiceId = choice.id
            }) {
                RaisedBox(boxColor: self.selectedChoiceId == choice.id ? Color(red: 116/255, green: 192/255, blue: 252/255) : Color.clear) {
                    HStack {
                        Text(choice.label)
                            .font(Font.custom("HelvetiHand", size: 16))
                            .multilineTextAlignment(.leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        if self.selectedChoiceId == choice.id {
                            Image(systemName: "\(index + 1).circle.fill")
                        } else {
                            Image(systemName: "\(index + 1).circle")
                        }
                    }
                    .padding(12)
                }
            }
            .foregroundColor(.primary)
        }
    }
}

struct VoteChoicesGridView: View {
    let choices: [Choice]
    @Binding var selectedChoiceId: String?
    var body: some View {
        // Precompute chunked choices to help type-checker
        let enumeratedChoices = Array(choices.enumerated())
        let chunkedChoices = enumeratedChoices.chunked(into: 4)
        VStack {
            ForEach(chunkedChoices.indices, id: \ .self) { rowIndex in
                let row = chunkedChoices[rowIndex]
                HStack {
                    ForEach(row, id: \ .element.id) { index, choice in
                        Button(action: {
                            self.selectedChoiceId = choice.id
                        }) {
                            if self.selectedChoiceId == choice.id {
                                Image(systemName: "\(index + 1).circle.fill")
                                    .font(.largeTitle)
                                    .foregroundColor(.blue)
                            } else {
                                Image(systemName: "\(index + 1).circle")
                                    .font(.largeTitle)
                                    .foregroundColor(.blue)
                            }
                        }
                    }
                }
            }
        }
    }
}

struct VoteActionsView: View {
    let skipAction: () -> Void
    let submitAction: () -> Void
    let submitDisabled: Bool
    var body: some View {
        HStack(spacing: 20) {
            RaisedButton(title: LocalizedStrings.Vote.skip, backgroundColor: Color(red: 0.9, green: 0.9, blue: 0.9), action: skipAction)
            Spacer(minLength: 0)
            RaisedButton(title: LocalizedStrings.Vote.submit, backgroundColor: submitDisabled ? Color(red: 0.3, green: 0.3, blue: 0.3) : Color(red: 0.62, green: 0.83, blue: 1.0), action: submitAction)

        }
        .padding(.vertical, 48)
    }
}

struct VoteScreen_Previews: PreviewProvider {
    static var previews: some View {
        VoteScreen(isPresented: .constant(true), navigationState: NavigationState())
    }
}

extension Array {
    func chunked(into size: Int) -> [[Element]] {
        return stride(from: 0, to: count, by: size).map {
            Array(self[$0 ..< Swift.min($0 + size, count)])
        }
    }
}
