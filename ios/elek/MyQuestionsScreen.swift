import SwiftUI

struct MyQuestionsScreen: View {
    @StateObject private var viewModel = MyQuestionsViewModel()

    var body: some View {
        NavigationView {
            List(viewModel.questions) { question in
                VStack(alignment: .leading) {
                    Text(question.label)
                        .font(.headline)
                    Text(question.category)
                        .font(.subheadline)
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
    @Published var questions: [Question] = []
    private var isLoading = false

    func fetchMyVotedQuestions() {
        guard !isLoading else { return }
        isLoading = true

        ApiService.shared.getMyVotes { result in
            self.isLoading = false
            switch result {
            case .success(let questions):
                self.questions = questions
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
