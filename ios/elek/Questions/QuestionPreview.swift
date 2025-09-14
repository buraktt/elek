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
        HStack(alignment: .top, spacing: 12) {
            // CategoryTag requires a category id; callers can embed a separate
            // CategoryTag if they need one. Keep this preview minimal.

            VStack(alignment: .leading, spacing: 6) {
                Text(questionText)
                    .font(.headline)
                    .foregroundColor(.primary)
                    .fixedSize(horizontal: false, vertical: true)

                if let choice = choiceText, !choice.isEmpty {
                    Text(choice)
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer()
        }
        .padding(12)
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
