import SwiftUI

struct QuestionPreview: View {
    let question: Question?

    var body: some View {
        Group {
            if let q = question {
                HStack(alignment: .top, spacing: 12) {
                    // Category tag if available
                    CategoryTag(categoryId: q.category)

                    VStack(alignment: .leading, spacing: 6) {
                        Text(q.text)
                            .font(.headline)
                            .foregroundColor(.primary)
                            .fixedSize(horizontal: false, vertical: true)

                        HStack(spacing: 12) {
                            Text(String(format: LocalizedStrings.Question.votes, q.votes ?? 0))
                                .font(.caption)
                                .foregroundColor(.secondary)
                            Text("\(q.comments ?? 0) comments")
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                    }
                    Spacer()
                }
                .padding(12)
                .background(Color(UIColor.secondarySystemBackground))
            }
        }
    }
}

struct QuestionPreview_Previews: PreviewProvider {
    static var previews: some View {
        QuestionPreview(question: Question(
            id: "001",
            text: "Preview question text goes here and may wrap across multiple lines",
            category: "music",
            choices: [],
            votes: 10,
            skips: 0,
            likes: 0,
            dislikes: 0,
            choice: nil,
            reaction: nil,
            comments: 3,
            isFollowing: false
        ))
    }
}
