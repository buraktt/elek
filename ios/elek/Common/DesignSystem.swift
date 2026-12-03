import SwiftUI
import UIKit

/// The shared pastel palette of both clients (Android `ElekColors` in `ui/theme/Theme.kt`).
/// Flat colour only: no gradients, no shadows. Usage rules live in `.agents/docs/design.md`.
enum ElekColor {
    // Canvas: one flat off-white with a pink cast. There are no gradients anywhere.
    static let canvas = Color(hex: 0xFCF7FB)
    // Kept for call sites that still name the old gradient stops.
    static let canvasTop = canvas
    static let canvasMid = canvas
    static let canvasBottom = canvas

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

enum ElekRadius {
    static let card: CGFloat = 20
    static let button: CGFloat = 14
    static let pill: CGFloat = 100
    static let sheet: CGFloat = 24
    static let bar: CGFloat = 24
}

/// Whitespace carries the hierarchy, so the scale is generous.
enum ElekSpacing {
    static let xs: CGFloat = 4
    static let sm: CGFloat = 8
    static let md: CGFloat = 12
    static let lg: CGFloat = 16
    static let xl: CGFloat = 28
    static let xxl: CGFloat = 40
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

/// Typography-first scale (Android `ElekTypography` in `ui/theme/Type.kt`).
/// Everything is a clean sans-serif; headings are oversized and tightly tracked.
extension Font {
    static let elekDisplay = Font.system(size: 40, weight: .bold)
    static let elekTitle = Font.system(size: 32, weight: .bold)
    static let elekHeadline = Font.system(size: 22, weight: .semibold)
    static let elekRowTitle = Font.system(size: 17, weight: .medium)
    static let elekButton = Font.system(size: 16, weight: .semibold)
    static let elekBody = Font.system(size: 15)
    static let elekBodySmall = Font.system(size: 13)
    static let elekCaption = Font.system(size: 13, weight: .medium)
    static let elekMonoSmall = Font.system(size: 11, weight: .semibold)
}

// MARK: - Modifiers

private struct ElekCanvas: ViewModifier {
    func body(content: Content) -> some View {
        content.background(ElekColor.canvas.ignoresSafeArea())
    }
}

extension View {
    /// Screen background: one flat off-white. Screens keep their content on top of it.
    func elekCanvas() -> some View {
        modifier(ElekCanvas())
    }

    /// Tinted ink for labels that sit on a pastel fill.
    func elekOnFill() -> some View {
        foregroundColor(ElekColor.ink)
    }
}

// MARK: - Components

/// Title block of every screen: an oversized title, the thin colour rule and an optional
/// muted subtitle (Android `ElekScreenHeader`). Pushed screens keep the navigation bar for the
/// back button only, so the title appears exactly once, here.
struct ElekScreenHeader<Trailing: View>: View {
    private let title: String
    private let subtitle: String?
    private let overline: String?
    private let accent: Color
    private let trailing: Trailing

    init(
        title: String,
        subtitle: String? = nil,
        overline: String? = nil,
        accent: Color = ElekColor.pink,
        @ViewBuilder trailing: () -> Trailing
    ) {
        self.title = title
        self.subtitle = subtitle
        self.overline = overline
        self.accent = accent
        self.trailing = trailing()
    }

    var body: some View {
        HStack(alignment: .top, spacing: ElekSpacing.sm) {
            VStack(alignment: .leading, spacing: ElekSpacing.md) {
                if let overline {
                    Text(overline.uppercased())
                        .font(.elekMonoSmall)
                        .tracking(1.2)
                        .foregroundColor(accent)
                }
                Text(title)
                    .font(.elekDisplay)
                    .tracking(-0.8)
                    .foregroundColor(ElekColor.ink)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
                Capsule()
                    .fill(accent)
                    .frame(width: 28, height: 3)
                if let subtitle {
                    Text(subtitle)
                        .font(.elekBody)
                        .foregroundColor(ElekColor.inkSoft)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            trailing
        }
        .padding(.horizontal, ElekSpacing.lg)
        .padding(.top, ElekSpacing.sm)
        .padding(.bottom, ElekSpacing.md)
    }
}

extension ElekScreenHeader where Trailing == EmptyView {
    /// Header without a trailing action: `ElekScreenHeader(title: "olaylar")`.
    init(title: String, subtitle: String? = nil, overline: String? = nil, accent: Color = ElekColor.pink) {
        self.init(title: title, subtitle: subtitle, overline: overline, accent: accent) { EmptyView() }
    }
}

/// Small uppercase label that opens a list or group of cards (Android `SectionLabel`).
struct SectionLabel: View {
    let text: String
    var color: Color = ElekColor.inkFaint

    init(_ text: String, color: Color = ElekColor.inkFaint) {
        self.text = text
        self.color = color
    }

    var body: some View {
        Text(text.uppercased())
            .font(.elekMonoSmall)
            .tracking(1.2)
            .foregroundColor(color)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.vertical, ElekSpacing.sm)
    }
}

/// Flat rounded rectangle: a hairline border and the tinted fill do the work, never a shadow
/// (Android `PastelCard`).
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
            .background(RoundedRectangle(cornerRadius: ElekRadius.card).fill(tone))
            .overlay(
                RoundedRectangle(cornerRadius: ElekRadius.card)
                    .stroke(ElekColor.hairline, lineWidth: 1)
            )
    }
}

/// Flat capsule label for categories, states and counters (Android `PastelPill`).
struct PastelPill: View {
    let text: String
    var tone: Color = ElekColor.pinkSoft
    var systemImage: String?

    var body: some View {
        HStack(spacing: ElekSpacing.xs + 2) {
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
        .padding(.vertical, 6)
        .background(Capsule().fill(tone))
    }
}

/// Rounded square accent with an icon inside; used for list rows and setting groups.
struct PastelIconBadge: View {
    let systemImage: String
    var tone: Color = ElekColor.pinkSoft

    var body: some View {
        Image(systemName: systemImage)
            .font(.system(size: 17, weight: .semibold))
            .foregroundColor(ElekColor.ink)
            .frame(width: 40, height: 40)
            .background(RoundedRectangle(cornerRadius: 13).fill(tone))
    }
}

extension Color {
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
            .font: UIFont.systemFont(ofSize: 17, weight: .semibold),
            .foregroundColor: UIColor(ElekColor.ink),
        ]
        navBar.largeTitleTextAttributes = [
            .font: UIFont.systemFont(ofSize: 34, weight: .bold),
            .foregroundColor: UIColor(ElekColor.ink),
        ]
        UINavigationBar.appearance().standardAppearance = navBar
        UINavigationBar.appearance().compactAppearance = navBar
        UINavigationBar.appearance().scrollEdgeAppearance = navBar
        UINavigationBar.appearance().tintColor = UIColor(ElekColor.pinkDeep)
    }
}
