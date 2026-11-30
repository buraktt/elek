import SwiftUI

/// Rounded card with the app's hairline border and tinted offset shadow.
struct RaisedBox<Content: View>: View {
    let content: Content
    let boxColor: Color

    /// The fill color with its brightness lowered, never a grey (Android `Color.raisedShadow`).
    var shadowColor: Color {
        boxColor.elekShadow
    }

    init(boxColor: Color, @ViewBuilder content: () -> Content) {
        self.boxColor = boxColor
        self.content = content()
    }

    var body: some View {
        VStack(spacing: ElekSpacing.sm) {
            content
        }
        .frame(maxWidth: .infinity)
        .background(
            RoundedRectangle(cornerRadius: ElekRadius.card)
                .fill(boxColor)
                .shadow(color: shadowColor.opacity(0.7), radius: 0, x: 0, y: 4)
        )
        .overlay(
            RoundedRectangle(cornerRadius: ElekRadius.card)
                .stroke(ElekColor.hairline, lineWidth: 1)
        )
    }
}
