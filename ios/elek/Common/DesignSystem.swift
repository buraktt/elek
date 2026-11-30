import SwiftUI
import UIKit

/// The shared pastel palette of both clients (Android `ElekColors` in `ui/theme/Theme.kt`).
/// Values, usage rules and the component map live in `.agents/docs/design.md`.
enum ElekColor {
    // Canvas: the vertical screen gradient.
    static let canvasTop = Color(hex: 0xFFF6FB)
    static let canvasMid = Color(hex: 0xFBF8FF)
    static let canvasBottom = Color(hex: 0xF2F7FF)

    // Surfaces.
    static let surface = Color.white
    static let surfaceMuted = Color(hex: 0xFDF7FC)
    static let hairline = Color(hex: 0xEFEAF6)

    // Text and icons.
    static let ink = Color(hex: 0x232338)
    static let inkSoft = Color(hex: 0x5F6480)
    static let inkFaint = Color(hex: 0x9BA0B8)

    // Pink: the warm half of the brand.
    static let pink = Color(hex: 0xFF9EC4)
    static let pinkSoft = Color(hex: 0xFFD3E4)
    static let pinkMist = Color(hex: 0xFFF0F7)
    static let pinkDeep = Color(hex: 0xE05C8C)

    // Blue: the cool half of the brand.
    static let blue = Color(hex: 0x9CC2FF)
    static let blueSoft = Color(hex: 0xD6E6FF)
    static let blueMist = Color(hex: 0xEFF5FF)
    static let blueDeep = Color(hex: 0x4F7DE6)

    // Small accents.
    static let lilac = Color(hex: 0xC9B8F5)
    static let lilacMist = Color(hex: 0xF3EDFF)
    static let lilacDeep = Color(hex: 0x7B5FD1)
    static let mint = Color(hex: 0xA9E5C8)
    static let mintMist = Color(hex: 0xEAFBF2)
    static let mintDeep = Color(hex: 0x2F9A6B)
    static let peach = Color(hex: 0xFFD1B3)
    static let peachMist = Color(hex: 0xFFF3EA)
    static let peachDeep = Color(hex: 0xD97B45)
    static let lemon = Color(hex: 0xFFE9A6)
    static let lemonMist = Color(hex: 0xFFFBEA)
    static let lemonDeep = Color(hex: 0xB08A22)

    static let error = Color(hex: 0xE8517A)
}

/// The only gradients in the app (Android `ElekGradients`).
enum ElekGradient {
    static let brand = LinearGradient(
        colors: [ElekColor.pink, ElekColor.lilac, ElekColor.blue],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
    static let warm = LinearGradient(
        colors: [Color(hex: 0xFFB3CE), Color(hex: 0xFFD9C2)],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
    static let cool = LinearGradient(
        colors: [ElekColor.blue, Color(hex: 0xB7A6F5)],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
    static let canvas = LinearGradient(
        colors: [ElekColor.canvasTop, ElekColor.canvasMid, ElekColor.canvasBottom],
        startPoint: .top,
        endPoint: .bottom
    )
}

enum ElekRadius {
    static let card: CGFloat = 20
    static let button: CGFloat = 18
    static let pill: CGFloat = 100
    static let sheet: CGFloat = 28
    static let bar: CGFloat = 24
}

enum ElekSpacing {
    static let xs: CGFloat = 4
    static let sm: CGFloat = 8
    static let md: CGFloat = 12
    static let lg: CGFloat = 16
    static let xl: CGFloat = 24
    static let xxl: CGFloat = 32
}

extension Color {
    /// Hex literal such as `Color(hex: 0xFF9EC4)`; the palette is written this way so both
    /// clients can be compared value by value.
    init(hex: UInt32, opacity: Double = 1) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255,
            opacity: opacity
        )
    }
}

extension Font {
    /// The hand font for titles and buttons.
    static func elekHand(_ size: CGFloat) -> Font {
        .custom("HelvetiHand", size: size)
    }

    static let elekTitle = Font.elekHand(26)
    static let elekHeadline = Font.elekHand(22)
    static let elekButton = Font.elekHand(17)
    static let elekBody = Font.system(size: 15)
    static let elekCaption = Font.system(size: 12)
    static let elekMonoSmall = Font.system(size: 11, design: .monospaced)
}

// MARK: - Modifiers

private struct ElekCanvas: ViewModifier {
    func body(content: Content) -> some View {
        content.background(ElekGradient.canvas.ignoresSafeArea())
    }
}

extension View {
    /// Screen background: the vertical pastel canvas. Screens keep their content on top of it.
    func elekCanvas() -> some View {
        modifier(ElekCanvas())
    }

    /// Tinted ink for labels that sit on a pastel fill.
    func elekOnFill() -> some View {
        foregroundColor(ElekColor.ink)
    }
}

// MARK: - Components

/// Title block of a tab or list screen: hand-font title, optional muted subtitle and an
/// optional trailing action (Android `ElekScreenHeader`).
struct ElekScreenHeader<Trailing: View>: View {
    private let title: String
    private let subtitle: String?
    private let accent: Color
    private let trailing: Trailing

    init(
        title: String,
        subtitle: String? = nil,
        accent: Color = ElekColor.pink,
        @ViewBuilder trailing: () -> Trailing
    ) {
        self.title = title
        self.subtitle = subtitle
        self.accent = accent
        self.trailing = trailing()
    }

    var body: some View {
        HStack(spacing: ElekSpacing.md) {
            Circle()
                .fill(LinearGradient(colors: [accent, ElekColor.blue], startPoint: .top, endPoint: .bottom))
                .frame(width: 10, height: 10)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.elekTitle)
                    .foregroundColor(ElekColor.ink)
                if let subtitle {
                    Text(subtitle)
                        .font(.elekCaption)
                        .foregroundColor(ElekColor.inkSoft)
                }
            }
            Spacer(minLength: ElekSpacing.sm)
            trailing
        }
        .padding(.horizontal, ElekSpacing.lg)
        .padding(.vertical, ElekSpacing.md)
    }
}

extension ElekScreenHeader where Trailing == EmptyView {
    /// Header without a trailing action: `ElekScreenHeader(title: "olaylar")`.
    init(title: String, subtitle: String? = nil, accent: Color = ElekColor.pink) {
        self.init(title: title, subtitle: subtitle, accent: accent) { EmptyView() }
    }
}

/// Card with the app's hard offset shadow and a hairline border (Android `PastelCard`).
struct PastelCard<Content: View>: View {
    private let tone: Color
    private let padding: CGFloat
    private let content: Content

    init(tone: Color = ElekColor.surface, padding: CGFloat = ElekSpacing.lg, @ViewBuilder content: () -> Content) {
        self.tone = tone
        self.padding = padding
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: ElekSpacing.sm) { content }
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                RoundedRectangle(cornerRadius: ElekRadius.card)
                    .fill(tone)
                    .shadow(color: tone.elekShadow.opacity(0.7), radius: 0, x: 0, y: 4)
            )
            .overlay(
                RoundedRectangle(cornerRadius: ElekRadius.card)
                    .stroke(ElekColor.hairline, lineWidth: 1)
            )
    }
}

/// Small rounded label for categories, states and counters (Android `PastelPill`).
struct PastelPill: View {
    let text: String
    var tone: Color = ElekColor.pink
    var systemImage: String?

    var body: some View {
        HStack(spacing: ElekSpacing.xs) {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(.system(size: 11, weight: .semibold))
            }
            Text(text)
                .font(.elekMonoSmall)
                .lineLimit(1)
        }
        .foregroundColor(ElekColor.ink)
        .padding(.horizontal, ElekSpacing.md)
        .padding(.vertical, ElekSpacing.xs)
        .background(Capsule().fill(tone.opacity(0.35)))
    }
}

/// Circular accent with an icon inside; used for list rows and setting groups.
struct PastelIconBadge: View {
    let systemImage: String
    var tone: Color = ElekColor.pink

    var body: some View {
        Image(systemName: systemImage)
            .font(.system(size: 17, weight: .semibold))
            .foregroundColor(ElekColor.ink)
            .frame(width: 40, height: 40)
            .background(Circle().fill(tone.opacity(0.35)))
    }
}

extension Color {
    /// Soft tinted shadow: the fill with its brightness lowered, never a grey
    /// (Android `Color.raisedShadow`).
    var elekShadow: Color {
        let uiColor = UIColor(self)
        var hue: CGFloat = 0
        var saturation: CGFloat = 0
        var brightness: CGFloat = 0
        var alpha: CGFloat = 0
        guard uiColor.getHue(&hue, saturation: &saturation, brightness: &brightness, alpha: &alpha) else {
            return self
        }
        return Color(
            UIColor(hue: hue, saturation: saturation, brightness: max(brightness - 0.18, 0.08), alpha: alpha)
        )
    }

    /// Ink on pastel fills, white only on deep tones (Android `Color.readableForeground`).
    var readableForeground: Color {
        let uiColor = UIColor(self)
        var red: CGFloat = 0
        var green: CGFloat = 0
        var blue: CGFloat = 0
        var alpha: CGFloat = 0
        uiColor.getRed(&red, green: &green, blue: &blue, alpha: &alpha)
        func linear(_ component: CGFloat) -> CGFloat {
            component <= 0.03928 ? component / 12.92 : pow((component + 0.055) / 1.055, 2.4)
        }
        let luminance = 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
        return luminance > 0.35 ? ElekColor.ink : .white
    }
}

/// Applies the palette to the system bars; the design is light-only (see `.agents/docs/design.md`).
enum ElekAppearance {
    static func configure() {
        let tabBar = UITabBarAppearance()
        tabBar.configureWithOpaqueBackground()
        tabBar.backgroundColor = UIColor(ElekColor.surface)
        tabBar.shadowColor = UIColor(ElekColor.hairline)
        UITabBar.appearance().standardAppearance = tabBar
        UITabBar.appearance().scrollEdgeAppearance = tabBar
        UITabBar.appearance().unselectedItemTintColor = UIColor(ElekColor.inkFaint)

        let navBar = UINavigationBarAppearance()
        navBar.configureWithTransparentBackground()
        navBar.titleTextAttributes = [
            .font: UIFont(name: "HelvetiHand", size: 20) ?? UIFont.systemFont(ofSize: 20, weight: .semibold),
            .foregroundColor: UIColor(ElekColor.ink),
        ]
        navBar.largeTitleTextAttributes = [
            .font: UIFont(name: "HelvetiHand", size: 30) ?? UIFont.systemFont(ofSize: 30, weight: .bold),
            .foregroundColor: UIColor(ElekColor.ink),
        ]
        UINavigationBar.appearance().standardAppearance = navBar
        UINavigationBar.appearance().compactAppearance = navBar
        UINavigationBar.appearance().scrollEdgeAppearance = navBar
        UINavigationBar.appearance().tintColor = UIColor(ElekColor.pinkDeep)
    }
}
