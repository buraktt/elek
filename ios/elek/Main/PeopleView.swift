import SwiftUI

struct PeopleView: View {
    @State private var users: [SimilarUser] = []
    @State private var isLoading = false
    @State private var errorMessage: String? = nil
    @State private var hasLoaded = false

    var body: some View {
        NavigationView {
            VStack(spacing: 0) {
                ElekScreenHeader(title: LocalizedStrings.Common.people, accent: ElekColor.blue)

                if isLoading {
                    Spacer()
                    ProgressView()
                        .tint(ElekColor.pinkDeep)
                    Spacer()
                } else if let errorMessage = errorMessage {
                    Spacer()
                    Text(errorMessage)
                        .font(.elekBody)
                        .foregroundColor(ElekColor.error)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, ElekSpacing.xl)
                    Spacer()
                } else if users.isEmpty && hasLoaded {
                    emptyState
                } else {
                    ScrollView {
                        VStack(spacing: ElekSpacing.md) {
                            ForEach(users) { user in
                                NavigationLink(destination: ProfileView(userId: user.id)) {
                                    personRow(user)
                                }
                                .buttonStyle(PlainButtonStyle())
                            }
                        }
                        .padding(.horizontal, ElekSpacing.lg)
                        .padding(.vertical, ElekSpacing.md)
                    }
                }
            }
            .elekCanvas()
            // Tab root: the oversized ElekScreenHeader is the only title.
            .navigationBarHidden(true)
            .onAppear(perform: loadIfNeeded)
            .refreshable {
                await refreshUsers()
            }
        }
    }

    /// One person: avatar with the pastel ring, name in ink and age in the soft tone.
    private func personRow(_ user: SimilarUser) -> some View {
        RaisedBox(boxColor: ElekColor.surface) {
            HStack(spacing: ElekSpacing.md) {
                ProfileImageView(imageUrl: nil, size: 44, useThumbnail: true, ring: true)

                VStack(alignment: .leading, spacing: 2) {
                    Text(user.name)
                        .font(.elekRowTitle)
                        .foregroundColor(ElekColor.ink)
                        .lineLimit(1)
                    Text(String(format: LocalizedStrings.Account.age, user.age))
                        .font(.elekBodySmall)
                        .foregroundColor(ElekColor.inkSoft)
                }

                Spacer(minLength: ElekSpacing.sm)

                Image(systemName: "chevron.right")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(ElekColor.inkFaint)
            }
            .padding(ElekSpacing.lg)
        }
    }

    private var emptyState: some View {
        VStack(spacing: ElekSpacing.md) {
            Image(systemName: "person.3")
                .resizable()
                .scaledToFit()
                .frame(width: 90, height: 90)
                .foregroundColor(ElekColor.inkFaint)
            Text(LocalizedStrings.Common.noItemsYet)
                .font(.elekHeadline)
                .foregroundColor(ElekColor.inkSoft)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func loadIfNeeded() {
        // Only load data once; don't reload when navigating back to this tab
        if !hasLoaded {
            load()
        }
    }

    private func load() {
        hasLoaded = true
        isLoading = true
        errorMessage = nil
        ApiService.shared.getSimilarUsers { result in
            isLoading = false
            switch result {
            case let .success(list):
                self.users = list
            case let .failure(err):
                self.errorMessage = err.localizedDescription
            }
        }
    }

    private func refreshUsers() async {
        return await withCheckedContinuation { continuation in
            ApiService.shared.getSimilarUsers { result in
                switch result {
                case let .success(list):
                    self.users = list
                    self.errorMessage = nil
                case let .failure(err):
                    self.errorMessage = err.localizedDescription
                }
                continuation.resume()
            }
        }
    }
}

struct PeopleView_Previews: PreviewProvider {
    static var previews: some View {
        PeopleView()
    }
}
