import SwiftUI

struct PeopleView: View {
    @State private var users: [SimilarUser] = []
    @State private var isLoading = false
    @State private var errorMessage: String? = nil
    @State private var hasLoaded = false

    var body: some View {
        NavigationView {
            ZStack {
                if isLoading {
                    ProgressView()
                } else if let errorMessage = errorMessage {
                    Text(errorMessage)
                        .foregroundColor(.red)
                } else {
                    List(users) { user in
                        NavigationLink(destination: ProfileView(userId: user.id)) {
                            HStack {
                                ProfileImageView(imageUrl: nil, size: 40, useThumbnail: true)
                                VStack(alignment: .leading) {
                                    Text(user.name)
                                        .font(.headline)
                                    Text("Age: \(user.age)")
                                        .font(.subheadline)
                                }
                            }
                        }
                        .listRowBackground(Color(UIColor.secondarySystemBackground))
                    }
                    // .listStyle(.plain)
                    .scrollContentBackground(.hidden)
                    .background(Color(UIColor.systemBackground))
                }
            }
            .navigationTitle(LocalizedStrings.Common.people)
            .onAppear(perform: loadIfNeeded)
            .refreshable {
                await refreshUsers()
            }
        }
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
            case .success(let list):
                self.users = list
            case .failure(let err):
                self.errorMessage = err.localizedDescription
            }
        }
    }

    private func refreshUsers() async {
        return await withCheckedContinuation { continuation in
            ApiService.shared.getSimilarUsers { result in
                switch result {
                case .success(let list):
                    self.users = list
                    self.errorMessage = nil
                case .failure(let err):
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
