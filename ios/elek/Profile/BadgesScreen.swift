import SwiftUI

struct BadgesScreen: View {
    let userId: String
    @State private var expiringBadges: [Badge] = []
    @State private var permanentBadges: [Badge] = []
    @State private var isLoading = true
    @State private var error: Error?

    var body: some View {
        ScrollView {
            LazyVStack(spacing: ElekSpacing.md) {
                if isLoading {
                    ProgressView()
                        .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
                        .scaleEffect(1.5)
                        .padding(.top, ElekSpacing.xxl)
                } else if let error = error {
                    Text("Error: \(error.localizedDescription)")
                        .font(.elekBody)
                        .foregroundColor(ElekColor.error)
                        .multilineTextAlignment(.center)
                        .padding(.top, ElekSpacing.xxl)
                } else {
                    if !expiringBadges.isEmpty {
                        sectionHeader("Expiring")
                        ForEach(expiringBadges) { badge in
                            badgeRow(badge, tone: ElekColor.lemonMist, showsExpiry: true)
                        }
                    }
                    if !permanentBadges.isEmpty {
                        sectionHeader("Permanent")
                        ForEach(permanentBadges) { badge in
                            badgeRow(badge, tone: ElekColor.lilacMist, showsExpiry: false)
                        }
                    }
                }
            }
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.vertical, ElekSpacing.sm)
        }
        .elekCanvas()
        .onAppear(perform: fetchBadges)
        .navigationTitle("Badges")
    }

    /// Section label between the badge groups: hand font in the soft ink tone.
    private func sectionHeader(_ title: String) -> some View {
        Text(title)
            .font(.elekHeadline)
            .foregroundColor(ElekColor.inkSoft)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, ElekSpacing.xs)
    }

    /// One badge as a tinted card: the artwork on a white circle, name and expiry, faint chevron.
    private func badgeRow(_ badge: Badge, tone: Color, showsExpiry: Bool) -> some View {
        NavigationLink(destination: BadgeDetailScreen(badgeInfo: badge.info)) {
            PastelCard(tone: tone, padding: ElekSpacing.md) {
                HStack(spacing: ElekSpacing.md) {
                    Image(badge.info.image)
                        .resizable()
                        .scaledToFit()
                        .frame(width: 28, height: 28)
                        .frame(width: 44, height: 44)
                        .background(Circle().fill(ElekColor.surface))
                    VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                        Text(badge.badge)
                            .font(.elekBody)
                            .fontWeight(.semibold)
                            .foregroundColor(ElekColor.ink)
                        if showsExpiry, let expiresAt = badge.expiresAt {
                            Text("Expires: \(formattedDate(from: expiresAt))")
                                .font(.elekMonoSmall)
                                .foregroundColor(ElekColor.inkSoft)
                        }
                    }
                    Spacer(minLength: ElekSpacing.sm)
                    Image(systemName: "chevron.right")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(ElekColor.inkFaint)
                }
            }
        }
        .buttonStyle(PlainButtonStyle())
    }

    private func fetchBadges() {
        ApiService.shared.fetchBadges(userId: userId) { result in
            isLoading = false
            switch result {
            case let .success(badges):
                self.expiringBadges = badges.filter { $0.expiresAt != nil }
                self.permanentBadges = badges.filter { $0.expiresAt == nil }
            case let .failure(error):
                self.error = error
            }
        }
    }

    private func formattedDate(from dateString: String) -> String {
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateString) {
            let displayFormatter = DateFormatter()
            displayFormatter.dateStyle = .medium
            displayFormatter.timeStyle = .short
            return displayFormatter.string(from: date)
        }
        return dateString
    }
}
