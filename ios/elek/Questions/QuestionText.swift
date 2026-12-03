import SwiftUI

/// The question text on a pink mist card; ink text on the pastel fill.
struct QuestionText: View {
    let text: String

    var body: some View {
        RaisedBox(boxColor: ElekColor.pinkMist) {
            Text(text)
                .font(.elekTitle)
                .tracking(-0.5)
                .foregroundColor(ElekColor.ink)
                .multilineTextAlignment(.center)
                .lineSpacing(4)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity)
                .padding(.vertical, ElekSpacing.xl)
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
