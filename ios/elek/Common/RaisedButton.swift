import SwiftUI

struct RaisedButton: View {
    let title: String
    let backgroundColor: Color
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(Font.custom("HelvetiHand", size: 16))
                .padding()
                .padding(.horizontal, 24)
        }
        .buttonStyle(RaisedButtonStyle(backgroundColor: backgroundColor))
    }
}

struct RaisedButtonStyle: ButtonStyle {
    let backgroundColor: Color

    var shadowColor: Color {
        let uiColor = UIColor(backgroundColor)
        var hue: CGFloat = 0
        var saturation: CGFloat = 0
        var brightness: CGFloat = 0
        var alpha: CGFloat = 0

        if uiColor.getHue(&hue, saturation: &saturation, brightness: &brightness, alpha: &alpha) {
            let darkerBrightness = max(brightness - 0.2, 0)
            return Color(UIColor(hue: hue, saturation: saturation, brightness: darkerBrightness, alpha: alpha))
        } else {
            return backgroundColor
        }
    }

    var foregroundColor: Color {
        let uiColor = UIColor(backgroundColor)
        var red: CGFloat = 0
        var green: CGFloat = 0
        var blue: CGFloat = 0
        var alpha: CGFloat = 0

        uiColor.getRed(&red, green: &green, blue: &blue, alpha: &alpha)

        let luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue

        return luminance > 0.5 ? .black : .white
    }

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundColor(foregroundColor)
            .background(backgroundColor)
            .cornerRadius(16)
            .shadow(color: shadowColor, radius: 0, x: 0, y: configuration.isPressed ? 0 : 2)
            .scaleEffect(configuration.isPressed ? 0.98 : 1.0)
            .animation(.easeInOut(duration: 0.15), value: configuration.isPressed)
    }
}

struct RaisedButton_Previews: PreviewProvider {
    static var previews: some View {
        RaisedButton(
            title: "Preview Button",
            backgroundColor: .blue,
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
        let uiColor = UIColor(backgroundColor)
        var red: CGFloat = 0
        var green: CGFloat = 0
        var blue: CGFloat = 0
        var alpha: CGFloat = 0

        uiColor.getRed(&red, green: &green, blue: &blue, alpha: &alpha)

        let luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue

        return luminance > 0.5 ? .black : .white
    }

    var body: some View {
        Text(title)
            .font(Font.custom("HelvetiHand", size: 16))
            .padding()
            .padding(.horizontal, 24)
            .foregroundColor(foregroundColor)
            .background(backgroundColor)
            .cornerRadius(16)
    }
}
