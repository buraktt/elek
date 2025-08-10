import SwiftUI

struct BadgesScreen: View {
    let userId: String
    @State private var expiringBadges: [Badge] = []
    @State private var permanentBadges: [Badge] = []
    @State private var isLoading = true
    @State private var error: Error?

    var body: some View {
        VStack {
            if isLoading {
                ProgressView()
            } else if let error = error {
                Text("Error: \(error.localizedDescription)")
            } else {
                List {
                    if !expiringBadges.isEmpty {
                        Section(header: Text("Expiring")) {
                            ForEach(expiringBadges) { badge in
                                NavigationLink(destination: BadgeDetailScreen(badgeInfo: badge.info)) {
                                    HStack {
                                        Image(badge.info.image)
                                            .resizable()
                                            .frame(width: 30, height: 30)
                                        VStack(alignment: .leading) {
                                            Text(badge.badge)
                                            if let expiresAt = badge.expiresAt {
                                                Text("Expires: \(formattedDate(from: expiresAt))")
                                                    .font(.caption)
                                                    .foregroundColor(.secondary)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    if !permanentBadges.isEmpty {
                        Section(header: Text("Permanent")) {
                            ForEach(permanentBadges) { badge in
                                NavigationLink(destination: BadgeDetailScreen(badgeInfo: badge.info)) {
                                    HStack {
                                        Image(badge.info.image)
                                            .resizable()
                                            .frame(width: 30, height: 30)
                                        Text(badge.badge)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        .onAppear(perform: fetchBadges)
        .navigationTitle("Badges")
    }

    private func fetchBadges() {
        ApiService.shared.fetchBadges(userId: userId) { result in
            isLoading = false
            switch result {
            case .success(let badges):
                self.expiringBadges = badges.filter { $0.expiresAt != nil }
                self.permanentBadges = badges.filter { $0.expiresAt == nil }
            case .failure(let error):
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
