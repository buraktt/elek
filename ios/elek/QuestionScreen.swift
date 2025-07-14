import SwiftUI

struct QuestionScreen: View {
    let questionId: String
    @State private var question: Question?
    @State private var errorMessage: String?

    var body: some View {
        VStack {
            if let question = question {
                Text(question.label)
                    .font(.title)
                    .padding()
                ForEach(question.choices) { choice in
                    Button(action: {
                        // Handle choice selection
                    }) {
                        Text(choice.label)
                            .padding()
                            .background(Color.blue)
                            .foregroundColor(.white)
                            .cornerRadius(10)
                    }
                    .padding(.bottom, 5)
                }
            } else if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            } else {
                ProgressView()
            }
        }
        .onAppear(perform: loadQuestion)
    }

    private func loadQuestion() {
        ApiService.shared.getQuestion(questionId: questionId) { result in
            switch result {
            case .success(let question):
                self.question = question
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }
}
