import SwiftUI

struct ProfileView: View {
    let userId: String
    @State private var profile: Profile?
    @State private var isLoading = true
    @State private var errorMessage: String?

    var body: some View {
        VStack {
            if isLoading {
                ProgressView()
            } else if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            } else if let profile = profile {
                AsyncImage(url: URL(string: profile.profileImage)) { image in
                    image.resizable()
                } placeholder: {
                    ProgressView()
                }
                .frame(width: 100, height: 100)
                .clipShape(Circle())

                Text(profile.name)
                    .font(.title)
                Text("Age: \(profile.age)")
                Text("Comments: \(profile.comments)")
                Text("Likes: \(profile.likes)")
                Text("Dislikes: \(profile.dislikes)")
                Text("Votes: \(profile.votes)")
            }
        }
        .onAppear(perform: fetchProfile)
        .navigationTitle("Profile")
    }

    private func fetchProfile() {
        ApiService.shared.fetchProfile(userId: userId) { result in
            isLoading = false
            switch result {
            case .success(let profile):
                self.profile = profile
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }
}
