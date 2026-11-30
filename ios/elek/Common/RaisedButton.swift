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

    /// The fill color with its brightness lowered, never a grey (Android `Color.raisedShadow`).
    var shadowColor: Color {
        backgroundColor.elekShadow
    }

    /// Ink on pastel fills, white only on deep tones (Android `Color.readableForeground`).
    var foregroundColor: Color {
        backgroundColor.readableForeground
    }

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundColor(foregroundColor)
            .background(backgroundColor)
            .cornerRadius(ElekRadius.button)
            .shadow(color: shadowColor.opacity(0.7), radius: 0, x: 0, y: configuration.isPressed ? 0 : 2)
            .scaleEffect(configuration.isPressed ? 0.98 : 1.0)
            .animation(.easeInOut(duration: 0.15), value: configuration.isPressed)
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
