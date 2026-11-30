import SwiftUI

/// Flat rounded card: hairline border, no shadow.
struct RaisedBox<Content: View>: View {
    let content: Content
    let boxColor: Color

    init(boxColor: Color, @ViewBuilder content: () -> Content) {
        self.boxColor = boxColor
        self.content = content()
    }

    var body: some View {
        VStack(spacing: ElekSpacing.sm) {
            content
        }
        .frame(maxWidth: .infinity)
        .background(RoundedRectangle(cornerRadius: ElekRadius.card).fill(boxColor))
        .overlay(
            RoundedRectangle(cornerRadius: ElekRadius.card)
                .stroke(ElekColor.hairline, lineWidth: 1)
        )
    }
}
