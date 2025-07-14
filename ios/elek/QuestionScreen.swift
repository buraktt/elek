import SwiftUI

struct QuestionScreen: View {
    let questionId: String
    @State private var question: Question?
    @State private var errorMessage: String?

    var body: some View {
        VStack {
            if let question = question {
                Text(question.category)
                    .font(.subheadline)
                    .foregroundColor(.gray)
                Text(question.label)
                    .font(.title)
                    .padding()
                ForEach(question.choices) { choice in
                    HStack {
                        Text(choice.label)
                        Spacer()
                        Text("\(choice.votes ?? 0) votes")
                        Text(String(format: "%.1f%%", (Double(choice.votes ?? 0) / Double(question.votes ?? 1)) * 100))
                    }
                    .padding()
                }
                HStack {
                    Image(systemName: "chart.bar.fill")
                    Text("\(question.votes ?? 0) votes")
                    Spacer()
                    Image(systemName: "arrow.right.to.line")
                    Text("\(question.skips ?? 0) skips")
                    Spacer()
                    Image(systemName: "hand.thumbsup.fill")
                    Text("\(question.likes ?? 0) likes")
                    Spacer()
                    Image(systemName: "hand.thumbsdown.fill")
                    Text("\(question.dislikes ?? 0) dislikes")
                }
                .padding()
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
