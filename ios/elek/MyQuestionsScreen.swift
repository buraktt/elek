import SwiftUI

struct MyQuestionsScreen: View {
    @StateObject private var viewModel = MyQuestionsViewModel()

    var body: some View {
        NavigationView {
            List(viewModel.votes) { vote in
                NavigationLink(destination: QuestionScreen(questionId: vote.questionId)) {
                    VStack(alignment: .leading) {
                        Text(vote.question)
                            .font(.headline)
                        Text(vote.choice)
                            .font(.subheadline)
                    }
                }
            }
            .navigationTitle("My Voted Questions")
            .onAppear {
                viewModel.fetchMyVotedQuestions()
            }
        }
    }
}

class MyQuestionsViewModel: ObservableObject {
    @Published var votes: [Vote] = []
    private var isLoading = false

    func fetchMyVotedQuestions() {
        guard !isLoading else { return }
        isLoading = true

        ApiService.shared.getMyVotes { result in
            self.isLoading = false
            switch result {
            case .success(let votes):
                self.votes = votes
            case .failure(let error):
                print(error.localizedDescription)
            }
        }
    }
}

struct MyQuestionsScreen_Previews: PreviewProvider {
    static var previews: some View {
        MyQuestionsScreen()
    }
}
