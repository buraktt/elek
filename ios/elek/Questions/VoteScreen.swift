import SwiftUI

struct VoteScreen: View {
    @Binding var isPresented: Bool
    @State private var question: Question?
    @State private var selectedChoiceId: String?
    @State private var isLoading = false
    @State private var errorMessage: String?
    @ObservedObject var navigationState: NavigationState

    var body: some View {
        VStack {
            if isLoading {
                ProgressView()
            } else if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            } else if let question = question {
                VStack(alignment: .leading) {
                    VoteQuestionLabelView(question: question)

                    VoteChoicesListView(choices: question.choices, selectedChoiceId: $selectedChoiceId)

                    Spacer()

                    VoteChoicesGridView(choices: question.choices, selectedChoiceId: $selectedChoiceId)
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.bottom)

                    VoteActionsView(
                        skipAction: loadNextQuestion,
                        submitAction: {
                            guard let choiceId = selectedChoiceId else { return }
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
                        },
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
                self.errorMessage = error.localizedDescription
            }
        }
    }
}

struct VoteQuestionLabelView: View {
    let question: Question
    var body: some View {
        VStack(alignment: .leading) {
            Text(question.category)
                .font(.caption)
                .foregroundColor(.gray)
                .padding(.bottom, 2)
            Text(question.label)
                .font(.title2)
                .fontDesign(.rounded)
                .fontWeight(.black)
                .padding(.bottom, 20)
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
                HStack {
                    Text(choice.label)
                        .font(.headline)
                        .multilineTextAlignment(.leading)
                        .fontDesign(.rounded)
                        .fontWeight(.semibold)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    if self.selectedChoiceId == choice.id {
                        Image(systemName: "\(index + 1).circle.fill")
                    } else {
                        Image(systemName: "\(index + 1).circle")
                    }
                }
                .padding()
                .background(self.selectedChoiceId == choice.id ? Color.blue.opacity(0.1) : Color.clear)
                .cornerRadius(10)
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
        HStack {
            Button(action: skipAction) {
                Text(LocalizedStrings.Vote.skip)
                    .font(.headline)
                    .fontDesign(.monospaced)
                    .fontWeight(.black)
                    .foregroundColor(.gray)
                    .padding()
                    .background(Color.gray.opacity(0.1))
                    .cornerRadius(10)
                    .overlay(
                        RoundedRectangle(cornerRadius: 10)
                            .stroke(Color.gray, lineWidth: 1)
                    )
            }
            Spacer()
                .frame(maxWidth: .infinity)
            Button(action: submitAction) {
                Text(LocalizedStrings.Vote.submit)
                    .font(.body)
                    .fontDesign(.monospaced)
                    .fontWeight(.black)
                    .foregroundColor(.white)
                    .padding()
                    .background(Color.blue)
                    .cornerRadius(5)
                    .buttonStyle(.borderedProminent)
                    .controlSize(.small)
                    .buttonBorderShape(.automatic)
            }
            .disabled(submitDisabled)
        }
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
