import SwiftUI

struct RaisedButton: View {
    let title: String
    let backgroundColor: Color
    let action: () -> Void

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

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(Font.custom("HelvetiHand", size: 16))
                .foregroundColor(foregroundColor)
                .padding()
                // .frame(maxWidth: .infinity)
                .background(backgroundColor)
                .cornerRadius(10)
                .shadow(color: shadowColor, radius: 0, x: 0, y: 4)
                .padding(.horizontal, 24)
        }
    }
}
