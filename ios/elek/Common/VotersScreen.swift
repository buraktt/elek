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
            ElekScreenHeader(title: LocalizedStrings.Question.votersTitle, accent: ElekColor.blue)

            // Reuse QuestionPreview for consistent question display and show the selected choice
            QuestionPreview(questionText: question, choiceText: choice)
                .background(
                    RoundedRectangle(cornerRadius: ElekRadius.card)
                        .fill(ElekColor.blueMist)
                )
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.bottom, ElekSpacing.md)
            if isLoading {
                ProgressView()
                    .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
            } else if let errorMessage = errorMessage {
                Text(errorMessage)
                    .font(.elekBody)
                    .foregroundColor(ElekColor.error)
            } else {
                List(voters) { voter in
                    NavigationLink(destination: ProfileView(userId: voter.id)) {
                        HStack(spacing: ElekSpacing.md) {
                            ProfileImageView(imageUrl: voter.profileImage, size: 40, useThumbnail: true, ring: true)
                            VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                                Text(voter.name)
                                    .font(.elekRowTitle)
                                    .foregroundColor(ElekColor.ink)
                                Text(String(format: LocalizedStrings.Account.age, voter.age))
                                    .font(.elekBodySmall)
                                    .foregroundColor(ElekColor.inkSoft)
                            }
                        }
                    }
                    .listRowBackground(ElekColor.surface)
                }
                // .listStyle(.plain)
                .scrollContentBackground(.hidden)
            }
        }
        .elekCanvas()
        .onAppear(perform: loadVoters)
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func loadVoters() {
        ApiService.shared.getVoters(choiceId: choiceId) { result in
            isLoading = false
            switch result {
            case let .success(voters):
                self.voters = voters
            case let .failure(error):
                self.errorMessage = error.localizedDescription
            }
        }
    }
}
