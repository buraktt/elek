import SwiftUI

/// The question text on a pink mist card; ink text on the pastel fill.
struct QuestionText: View {
    let text: String

    var body: some View {
        RaisedBox(boxColor: ElekColor.pinkMist) {
            Text(text)
                .font(.elekHeadline)
                .foregroundColor(ElekColor.ink)
                .multilineTextAlignment(.center)
                .padding(.vertical, ElekSpacing.lg)
                .padding(.horizontal, ElekSpacing.lg)
        }
    }
}

struct QuestionText_Previews: PreviewProvider {
    static var previews: some View {
        QuestionText(text: "Sample Question")
            .previewLayout(.sizeThatFits)
            .padding()
    }
}
