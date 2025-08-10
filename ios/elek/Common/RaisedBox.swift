import SwiftUI

struct RaisedBox<Content: View>: View {
    let content: Content
    let boxColor: Color

    var shadowColor: Color {
        let uiColor = UIColor(boxColor)
        var hue: CGFloat = 0
        var saturation: CGFloat = 0
        var brightness: CGFloat = 0
        var alpha: CGFloat = 0

        if uiColor.getHue(&hue, saturation: &saturation, brightness: &brightness, alpha: &alpha) {
            let darkerBrightness = max(brightness - 0.2, 0)
            return Color(UIColor(hue: hue, saturation: saturation, brightness: darkerBrightness, alpha: alpha))
        } else {
            return boxColor
        }
    }

    init(boxColor: Color, @ViewBuilder content: () -> Content) {
        self.boxColor = boxColor
        self.content = content()
    }
    var body: some View {
        VStack(spacing: 8) {
            content
        }
        .padding(8)
        .frame(maxWidth: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 10)
                .fill(boxColor)
                .shadow(color: shadowColor, radius: 0, x: 0, y: 4)
                .padding(.horizontal, 8)
        )
    }
}
