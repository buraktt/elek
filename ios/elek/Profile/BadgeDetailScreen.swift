import SwiftUI

struct BadgeDetailScreen: View {
    let badgeInfo: BadgeInfo

    var body: some View {
        VStack(spacing: 0) {
            ElekScreenHeader(title: LocalizedStrings.Profile.badgesTitle, accent: ElekColor.lemon)

            ScrollView {
                VStack(spacing: ElekSpacing.md) {
                    PastelCard(tone: ElekColor.lemonMist) {
                        VStack(spacing: ElekSpacing.md) {
                            badgeArtwork
                            Text(badgeInfo.badge)
                                .font(.elekTitle)
                                .foregroundColor(ElekColor.ink)
                                .multilineTextAlignment(.center)
                            PastelPill(text: badgeInfo.type, tone: ElekColor.lilacMist)
                            Text(badgeInfo.description)
                                .font(.elekBody)
                                .foregroundColor(ElekColor.inkSoft)
                                .multilineTextAlignment(.center)
                        }
                        .frame(maxWidth: .infinity)
                    }

                    PastelCard {
                        Text("How to get it:")
                            .font(.elekHeadline)
                            .foregroundColor(ElekColor.ink)
                        Text(badgeInfo.howToGet)
                            .font(.elekBody)
                            .foregroundColor(ElekColor.inkSoft)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.vertical, ElekSpacing.md)
            }
        }
        .elekCanvas()
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
    }

    /// The badge artwork on a white circle so it reads on the tinted card.
    private var badgeArtwork: some View {
        Image(badgeInfo.image)
            .resizable()
            .scaledToFit()
            .frame(width: 72, height: 72)
            .frame(width: 112, height: 112)
            .background(Circle().fill(ElekColor.surface))
            .overlay(Circle().stroke(ElekColor.hairline, lineWidth: 1))
    }
}
