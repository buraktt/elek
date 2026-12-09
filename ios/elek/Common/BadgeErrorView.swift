import SwiftUI

struct BadgeErrorView: View {
    let mustHave: [String]?
    let mustNotHave: [String]?

    var body: some View {
        RaisedBox(boxColor: ElekColor.surface) {
            VStack(spacing: ElekSpacing.md) {
                Text("imler karşılanmıyor")
                    .font(.elekTitle)
                    .foregroundColor(ElekColor.ink)
                    .multilineTextAlignment(.center)

                if let mustHave = mustHave, !mustHave.isEmpty {
                    badgeSection(title: "Must Have", badges: mustHave, tone: ElekColor.lemonMist)
                }

                if let mustNotHave = mustNotHave, !mustNotHave.isEmpty {
                    badgeSection(title: "Must Not Have", badges: mustNotHave, tone: ElekColor.lilacMist)
                }
            }
            .padding(ElekSpacing.lg)
        }
    }

    /// A titled group of badge rows on a tinted fill.
    private func badgeSection(title: String, badges: [String], tone: Color) -> some View {
        VStack(alignment: .leading, spacing: ElekSpacing.sm) {
            Text(title)
                .font(.elekBody)
                .fontWeight(.semibold)
                .foregroundColor(ElekColor.inkSoft)
                .frame(maxWidth: .infinity, alignment: .leading)

            ForEach(badges, id: \.self) { badgeName in
                let badgeInfo = BadgeInfo.allBadges.first { $0.badge == badgeName } ?? BadgeInfo.defaultBadge
                NavigationLink(destination: BadgeDetailScreen(badgeInfo: badgeInfo)) {
                    BadgeRow(badgeInfo: badgeInfo, tone: tone)
                }
                .buttonStyle(PlainButtonStyle())
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct BadgeRow: View {
    let badgeInfo: BadgeInfo
    var tone: Color = ElekColor.lemonMist

    var body: some View {
        HStack(spacing: ElekSpacing.md) {
            Image(badgeInfo.image)
                .resizable()
                .scaledToFit()
                .frame(width: 28, height: 28)
                .frame(width: 40, height: 40)
                .background(Circle().fill(ElekColor.surface))
            Text(badgeInfo.badge)
                .font(.elekBody)
                .fontWeight(.semibold)
                .foregroundColor(ElekColor.ink)
            Spacer(minLength: ElekSpacing.sm)
            Image(systemName: "chevron.right")
                .font(.system(size: 13, weight: .semibold))
                .foregroundColor(ElekColor.inkFaint)
        }
        .padding(ElekSpacing.md)
        .background(
            RoundedRectangle(cornerRadius: ElekRadius.button)
                .fill(tone)
        )
        .overlay(
            RoundedRectangle(cornerRadius: ElekRadius.button)
                .stroke(ElekColor.hairline, lineWidth: 1)
        )
    }
}
