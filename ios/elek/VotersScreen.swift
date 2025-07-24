import SwiftUI

struct VotersScreen: View {
    let question: String
    let choice: String
    let choiceId: String

    @State private var voters: [Voter] = []
    @State private var isLoading = true
    @State private var errorMessage: String?

    var body: some View {
        VStack {
            Text(question)
                .font(.title)
                .padding()
            Text(choice)
                .font(.headline)
                .padding()

            if isLoading {
                ProgressView()
            } else if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            } else {
                List(voters) { voter in
                    NavigationLink(destination: ProfileView(userId: voter.userId)) {
                        HStack {
                            AsyncImage(url: URL(string: voter.profileImage)) { image in
                                image.resizable()
                            } placeholder: {
                                ProgressView()
                            }
                            .frame(width: 50, height: 50)
                            .clipShape(Circle())

                            VStack(alignment: .leading) {
                                Text(voter.name)
                                    .font(.headline)
                                Text("Age: \(voter.age)")
                                    .font(.subheadline)
                            }
                        }
                    }
                }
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
