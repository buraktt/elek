import SwiftUI

struct AnswerScreen: View {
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
                    Text(question.category)
                        .font(.caption)
                        .foregroundColor(.gray)
                        .padding(.bottom, 2)

                    Text(question.label)
                        .font(.title2)
                        .fontDesign(.rounded)
                        .fontWeight(.black)
                        .padding(.bottom, 20)

                    ForEach(question.choices) { choice in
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
                                    Image(systemName: "checkmark.circle.fill")
                                } else {
                                    Image(systemName: "circle")
                                }
                            }
                            .padding()
                            .background(self.selectedChoiceId == choice.id ? Color.blue.opacity(0.1) : Color.clear)
                            .cornerRadius(10)
                        }
                        .foregroundColor(.primary)
                    }

                    Spacer()

                    HStack {
                        Button(action: {
                            self.loadNextQuestion()
                        }) {
                            Text(LocalizedStrings.Answer.skip)
                                .font(.headline)
                                .foregroundColor(.blue)
                                .padding()
                                .frame(maxWidth: .infinity)
                                .background(Color.white)
                                .cornerRadius(10)
                                .overlay(
                                    RoundedRectangle(cornerRadius: 10)
                                        .stroke(Color.blue, lineWidth: 1)
                                )
                        }

                        Button(action: {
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
                        }) {
                            Text(LocalizedStrings.Answer.submit)
                                .font(.headline)
                                .foregroundColor(.white)
                                .padding()
                                .frame(maxWidth: .infinity)
                                .background(Color.blue)
                                .cornerRadius(10)
                        }
                        .disabled(selectedChoiceId == nil)
                    }
                    .padding(.horizontal)
                }
                .padding()
            } else {
                Text(LocalizedStrings.Answer.noQuestionAvailable)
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

struct AnswerScreen_Previews: PreviewProvider {
    static var previews: some View {
        AnswerScreen(isPresented: .constant(true), navigationState: NavigationState())
    }
}
