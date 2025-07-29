import SwiftUI

struct FollowedQuestionsScreen: View {
    @StateObject private var viewModel = FollowedQuestionsViewModel()

    var body: some View {
        List {
            ForEach(viewModel.questions) { question in
                NavigationLink(destination: QuestionScreen(questionId: question.questionId)) {
                    HStack {
                        Text(question.label)
                        Spacer()
                        Button(action: {
                            viewModel.unfollowQuestion(questionId: question.questionId)
                        }) {
                            Image(systemName: "hand.thumbsdown.fill")
                                .foregroundColor(.red)
                        }
                        .buttonStyle(BorderlessButtonStyle())
                    }
                }
                .onAppear {
                    if self.viewModel.questions.last?.id == question.id {
                        self.viewModel.fetchFollowedQuestions()
                    }
                }
            }
        }
        .navigationTitle(LocalizedStrings.FollowedQuestions.title)
        .onAppear {
            if viewModel.questions.isEmpty {
                viewModel.fetchFollowedQuestions()
            }
        }
        .refreshable {
            await viewModel.refreshFollowedQuestions()
        }
    }
}

class FollowedQuestionsViewModel: ObservableObject {
    @Published var questions: [FollowedQuestion] = []
    private var isLoading = false
    private var canLoadMore = true

    @MainActor
    func refreshFollowedQuestions() async {
        guard !isLoading else { return }
        isLoading = true

        let after = questions.first?.id

        ApiService.shared.getFollowedQuestions(after: after) { result in
            self.isLoading = false
            switch result {
            case .success(let newQuestions):
                if !newQuestions.isEmpty {
                    self.questions.insert(contentsOf: newQuestions, at: 0)
                }
            case .failure(let error):
                print(error.localizedDescription)
            }
        }
    }

    func fetchFollowedQuestions(before: String? = nil) {
        guard !isLoading, canLoadMore else { return }
        isLoading = true

        ApiService.shared.getFollowedQuestions(before: before) { result in
            self.isLoading = false
            switch result {
            case .success(let newQuestions):
                if newQuestions.isEmpty {
                    self.canLoadMore = false
                    return
                }
                if before == nil {
                    self.questions = newQuestions
                } else {
                    self.questions.append(contentsOf: newQuestions)
                }
            case .failure(let error):
                print(error.localizedDescription)
            }
        }
    }

    func unfollowQuestion(questionId: String) {
        ApiService.shared.unfollow(type: "question", parent: questionId) { result in
            switch result {
            case .success:
                self.questions.removeAll { $0.questionId == questionId }
            case .failure(let error):
                print(error.localizedDescription)
            }
        }
    }
}

struct FollowedQuestionsScreen_Previews: PreviewProvider {
    static var previews: some View {
        FollowedQuestionsScreen()
    }
}
