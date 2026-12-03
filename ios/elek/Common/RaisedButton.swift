import SwiftUI

struct RaisedButton: View {
    let title: String
    let backgroundColor: Color
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.elekButton)
                .padding(.vertical, ElekSpacing.md)
                .padding(.horizontal, ElekSpacing.xl)
        }
        .buttonStyle(RaisedButtonStyle(backgroundColor: backgroundColor))
    }
}

struct RaisedButtonStyle: ButtonStyle {
    let backgroundColor: Color

    /// Ink on pastel fills, white only on deep tones (Android `Color.readableForeground`).
    var foregroundColor: Color {
        backgroundColor.readableForeground
    }

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundColor(foregroundColor)
            .background(backgroundColor.opacity(configuration.isPressed ? 0.86 : 1))
            .cornerRadius(ElekRadius.button)
            .animation(.easeInOut(duration: 0.12), value: configuration.isPressed)
    }
}

struct RaisedButton_Previews: PreviewProvider {
    static var previews: some View {
        RaisedButton(
            title: "Preview Button",
            backgroundColor: ElekColor.pink,
            action: {}
        )
        .padding()
        .previewLayout(.sizeThatFits)
    }
}

/// A non-interactive label that visually matches `RaisedButton`.
struct RaisedButtonLabel: View {
    let title: String
    let backgroundColor: Color

    private var foregroundColor: Color {
        backgroundColor.readableForeground
    }

    var body: some View {
        Text(title)
            .font(.elekButton)
            .padding(.vertical, ElekSpacing.md)
            .padding(.horizontal, ElekSpacing.xl)
            .foregroundColor(foregroundColor)
            .background(backgroundColor)
            .cornerRadius(ElekRadius.button)
    }
}
