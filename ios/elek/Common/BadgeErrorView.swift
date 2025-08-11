import SwiftUI

struct BadgeErrorView: View {
    let mustHave: [String]?
    let mustNotHave: [String]?

    var body: some View {
        VStack {
            Text("Badges are not met")
                .font(.system(size: 24, weight: .bold))
                .foregroundColor(Color.primary)
                .padding(.bottom, 20)

            if let mustHave = mustHave, !mustHave.isEmpty {
                VStack(alignment: .leading) {
                    Text("Must Have")
                        .font(.system(size: 18, weight: .bold))
                        .foregroundColor(Color.primary)
                        .padding(.bottom, 10)

                    ForEach(mustHave, id: \.self) { badgeName in
                        let badgeInfo = BadgeInfo.allBadges.first { $0.badge == badgeName } ?? BadgeInfo.defaultBadge
                        NavigationLink(destination: BadgeDetailScreen(badgeInfo: badgeInfo)) {
                            BadgeRow(badgeInfo: badgeInfo)
                        }
                    }
                }
                .padding(.horizontal)
            }

            if let mustNotHave = mustNotHave, !mustNotHave.isEmpty {
                VStack(alignment: .leading) {
                    Text("Must Not Have")
                        .font(.system(size: 18, weight: .bold))
                        .foregroundColor(Color.primary)
                        .padding(.top, 20)
                        .padding(.bottom, 10)

                    ForEach(mustNotHave, id: \.self) { badgeName in
                        let badgeInfo = BadgeInfo.allBadges.first { $0.badge == badgeName } ?? BadgeInfo.defaultBadge
                        NavigationLink(destination: BadgeDetailScreen(badgeInfo: badgeInfo)) {
                            BadgeRow(badgeInfo: badgeInfo)
                        }
                    }
                }
                .padding(.horizontal)
            }
        }
        .padding()
        .background(Color(UIColor.systemBackground))
        .cornerRadius(12)
        .shadow(radius: 10)
    }
}

struct BadgeRow: View {
    let badgeInfo: BadgeInfo

    var body: some View {
        HStack {
            Image(badgeInfo.image)
                .resizable()
                .scaledToFit()
                .frame(width: 40, height: 40)
            Text(badgeInfo.badge)
                .font(.system(size: 16))
                .foregroundColor(Color.primary)
            Spacer()
        }
        .padding()
        .background(Color(UIColor.secondarySystemBackground))
        .cornerRadius(8)
    }
}
