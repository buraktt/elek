import SwiftUI

// Lightweight preview that accepts only textual inputs so callers don't need
// to pass a full `Question` model. This keeps the component simple and easy
// to use from many places (feed, comments, voters screen, etc.).
struct QuestionPreview: View {
    let questionText: String
    let choiceText: String?

    init(questionText: String, choiceText: String? = nil) {
        self.questionText = questionText
        self.choiceText = choiceText
    }

    var body: some View {
        HStack() {


            VStack(alignment: .leading, spacing: 6) {
                Text(questionText)
                    .font(.headline)
                    .foregroundColor(.primary)

                if let choice = choiceText, !choice.isEmpty {
                    Text(choice)
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                }
            }
            .padding(8)
            .background(Color(UIColor.systemBackground))
            .cornerRadius(8)
                        .frame(maxWidth: .infinity)

        }
         .padding(8)
        .background(Color(UIColor.secondarySystemBackground))
    }
}

struct QuestionPreview_Previews: PreviewProvider {
    static var previews: some View {
        QuestionPreview(questionText: "Preview question text goes here and may wrap across multiple lines", choiceText: "Choice A")
            .previewLayout(.sizeThatFits)
            .padding()
    }
}
