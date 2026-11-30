import SwiftUI

/// Small centered chip used as a date/placeholder header inside the inverted bubble list.
struct HeaderView: View {
    let text: String
    var isFlipped: Bool = true
    var id: String? = nil

    var body: some View {
        Text(text.uppercased())
            .font(.elekMonoSmall)
            .tracking(1.2)
            .foregroundColor(ElekColor.inkSoft)
            .padding(.horizontal, ElekSpacing.md)
            .padding(.vertical, ElekSpacing.xs)
            .background(
                Capsule()
                    .fill(ElekColor.surface)
                    .overlay(
                        Capsule()
                            .stroke(ElekColor.hairline, lineWidth: 1)
                    )
            )
            .rotationEffect(.degrees(isFlipped ? 180 : 0))
            .scaleEffect(x: isFlipped ? -1 : 1, y: 1, anchor: .center)
            .frame(maxWidth: .infinity, alignment: .center)
            .id(id)
    }
}

struct HeaderView_Previews: PreviewProvider {
    static var previews: some View {
        Group {
            HeaderView(text: "Today")
            HeaderView(text: "Yesterday", isFlipped: false)
        }
        .previewLayout(.sizeThatFits)
        .padding()
    }
}
