import SwiftUI

/// Lightweight preview that accepts only textual inputs so callers don't need
/// to pass a full `Question` model. This keeps the component simple and easy
/// to use from many places (feed, comments, voters screen, etc.).
struct QuestionPreview: View {
    let questionText: String
    let choiceText: String?

    init(questionText: String, choiceText: String? = nil) {
        self.questionText = questionText
        self.choiceText = choiceText
    }

    var body: some View {
        VStack(alignment: .leading, spacing: ElekSpacing.xs) {
            Text(questionText)
                .font(.elekRowTitle)
                .foregroundColor(ElekColor.ink)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)

            if let choice = choiceText, !choice.isEmpty {
                Text(choice)
                    .font(.elekCaption)
                    .foregroundColor(ElekColor.inkSoft)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, ElekSpacing.lg)
        .padding(.vertical, ElekSpacing.md)
    }
}

struct QuestionPreview_Previews: PreviewProvider {
    static var previews: some View {
        QuestionPreview(questionText: "Preview question text goes here and may wrap across multiple lines", choiceText: "Choice A")
            .previewLayout(.sizeThatFits)
            .padding()
    }
}
