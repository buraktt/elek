import SwiftUI

struct VotersScreen: View {
    let question: String
    let choice: String
    let choiceId: String


    @State private var voters: [Voter] = []
    @State private var isLoading = true
    @State private var errorMessage: String?

    var body: some View {
    VStack(spacing: 0) {
            // Reuse QuestionPreview for consistent question display and show the selected choice
            QuestionPreview(questionText: question, choiceText: choice)
            if isLoading {
                ProgressView()
            } else if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            } else {
                List(voters) { voter in
                    NavigationLink(destination: ProfileView(userId: voter.id)) {
                        HStack {
                            ProfileImageView(imageUrl: voter.profileImage, size: 40, useThumbnail: true)
                            VStack(alignment: .leading) {
                                Text(voter.name)
                                    .font(.headline)
                                Text("Age: \(voter.age)")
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
        .onAppear(perform: loadVoters)
        .navigationTitle("Voters")
    }

    private func loadVoters() {
        ApiService.shared.getVoters(choiceId: choiceId) { result in
            isLoading = false
            switch result {
            case .success(let voters):
                self.voters = voters
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }
}
