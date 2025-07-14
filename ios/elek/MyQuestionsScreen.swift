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
                .onAppear {
                    if question.id == viewModel.questions.last?.id {
                        viewModel.fetchMyVotedQuestions()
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
    @Published var questions: [Question] = []
    private var currentPage = 0
    private var totalPages = 1
    private var isLoading = false

    func fetchMyVotedQuestions() {
        guard !isLoading, currentPage < totalPages else { return }
        isLoading = true

        ApiService.shared.getMyVotes(page: currentPage) { result in
            self.isLoading = false
            switch result {
            case .success(let response):
                self.questions.append(contentsOf: response.questions)
                self.currentPage += 1
                self.totalPages = response.totalPages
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
