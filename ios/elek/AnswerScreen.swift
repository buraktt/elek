import SwiftUI

struct AnswerScreen: View {
    @Environment(\.presentationMode) var presentationMode
    @State private var question: Question?
    @State private var selectedChoiceId: String?
    @State private var isLoading = false
    @State private var errorMessage: String?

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
                        .font(.title)
                        .fontWeight(.bold)
                        .padding(.bottom, 20)

                    ForEach(question.choices) { choice in
                        Button(action: {
                            self.selectedChoiceId = choice.id
                        }) {
                            HStack {
                                Text(choice.label)
                                Spacer()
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
                            guard let question = question else { return }
                            ApiService.shared.saveVote(questionId: question.id, categoryId: question.categoryId, choiceId: nil) { result in
                                switch result {
                                case .success:
                                    presentationMode.wrappedValue.dismiss()
                                case .failure(let error):
                                    self.errorMessage = error.localizedDescription
                                }
                            }
                        }) {
                            Text("Skip")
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
                            guard let question = question, let choiceId = selectedChoiceId else { return }
                            ApiService.shared.saveVote(questionId: question.id, categoryId: question.categoryId, choiceId: choiceId) { result in
                                switch result {
                                case .success:
                                    presentationMode.wrappedValue.dismiss()
                                case .failure(let error):
                                    self.errorMessage = error.localizedDescription
                                }
                            }
                        }) {
                            Text("Submit")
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
                Text("No question available.")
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
        AnswerScreen()
    }
}
