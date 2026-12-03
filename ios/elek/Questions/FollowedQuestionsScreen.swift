import SwiftUI

struct FollowedQuestionsScreen: View {
    @StateObject private var viewModel = FollowedQuestionsViewModel()

    var body: some View {
        VStack(spacing: 0) {
            ElekScreenHeader(title: LocalizedStrings.FollowedQuestions.title, accent: ElekColor.lilac)

            List {
                ForEach(viewModel.questions) { question in
                    NavigationLink(destination: QuestionScreen(questionId: question.questionId, embeddedInTab: false)) {
                        Text(question.text)
                            .font(.elekRowTitle)
                            .foregroundColor(ElekColor.ink)
                            .multilineTextAlignment(.leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.vertical, ElekSpacing.xs)
                    }
                    .listRowBackground(ElekColor.surface)
                    .swipeActions(edge: .trailing) {
                        Button(role: .destructive) {
                            viewModel.unfollowQuestion(questionId: question.questionId)
                        } label: {
                            Image(systemName: "trash")
                        }
                    }
                    .onAppear {
                        if self.viewModel.questions.last?.id == question.id {
                            self.viewModel.fetchFollowedQuestions()
                        }
                    }
                }
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
        }
        .elekCanvas()
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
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

        // Call the API with completion handler
        ApiService.shared.getFollowedQuestions { result in
            Task {
                do {
                    let questions = try result.get()
                    await MainActor.run {
                        self.questions = questions
                    }
                } catch {
                    print("Failed to refresh followed questions: \(error)")
                }
                await MainActor.run {
                    self.isLoading = false
                }
            }
        }
    }

    @MainActor
    func fetchFollowedQuestions() {
        // Call the API with completion handler
        ApiService.shared.getFollowedQuestions { result in
            Task {
                do {
                    let questions = try result.get()
                    await MainActor.run {
                        self.questions = questions
                    }
                } catch {
                    print("Failed to fetch followed questions: \(error)")
                }
            }
        }
    }

    func unfollowQuestion(questionId: String) {
        // Call the API with completion handler
        ApiService.shared.unfollow(type: "question", parent: questionId) { result in
            Task {
                do {
                    _ = try result.get()
                    // Remove the question from the list
                    await MainActor.run {
                        self.questions.removeAll { $0.questionId == questionId }
                    }
                } catch {
                    print("Failed to unfollow question: \(error)")
                }
            }
        }
    }
}

struct FollowedQuestionsScreen_Previews: PreviewProvider {
    static var previews: some View {
        FollowedQuestionsScreen()
    }
}
