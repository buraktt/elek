import SwiftUI

struct MyQuestionsScreen: View {
    let onSelectQuestion: (String) -> Void
    @StateObject private var viewModel = MyQuestionsViewModel()
    @SwiftUI.Environment(\.presentationMode) var presentationMode

    var body: some View {
        NavigationView {
            List(viewModel.votes) { vote in
                Button(action: {
                    onSelectQuestion(vote.questionId)
                }) {
                    VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                        Text(vote.question)
                            .font(.elekBody)
                            .fontWeight(.semibold)
                            .foregroundColor(ElekColor.ink)
                        Text(vote.choice)
                            .font(.elekCaption)
                            .foregroundColor(ElekColor.inkSoft)
                    }
                }
                .listRowBackground(ElekColor.surface)
                .onAppear {
                    if self.viewModel.votes.last?.id == vote.id {
                        self.viewModel.fetchMyVotedQuestions(before: vote.id)
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .elekCanvas()
            .navigationTitle(LocalizedStrings.MyQuestions.myVotedQuestionsTitle)
            .navigationBarItems(trailing: Button(action: {
                presentationMode.wrappedValue.dismiss()
            }) {
                ZStack {
                    // Circle()
                    //     .fill(Color.gray.opacity(0.2))
                    //     .frame(width: 30, height: 30)
                    Image(systemName: "xmark")
                        .font(.system(size: 12))
                        .foregroundColor(ElekColor.inkSoft)
                }
            })
            .onAppear {
                if viewModel.votes.isEmpty {
                    viewModel.fetchMyVotedQuestions()
                }
            }
            .refreshable {
                await viewModel.refreshMyVotedQuestions()
            }
        }
    }
}

class MyQuestionsViewModel: ObservableObject {
    @Published var votes: [Vote] = []
    private var isLoading = false
    private var canLoadMore = true

    @MainActor
    func refreshMyVotedQuestions() async {
        guard !isLoading else { return }
        isLoading = true

        let after = votes.first?.id

        ApiService.shared.getMyVotes(after: after) { result in
            self.isLoading = false
            switch result {
            case let .success(newVotes):
                if !newVotes.isEmpty {
                    self.votes.insert(contentsOf: newVotes, at: 0)
                }
            case let .failure(error):
                print(error.localizedDescription)
            }
        }
    }

    func fetchMyVotedQuestions(before: String? = nil) {
        guard !isLoading, canLoadMore else { return }
        isLoading = true

        ApiService.shared.getMyVotes(before: before) { result in
            self.isLoading = false
            switch result {
            case let .success(newVotes):
                if newVotes.isEmpty {
                    self.canLoadMore = false
                    return
                }
                if before == nil {
                    self.votes = newVotes
                } else {
                    self.votes.append(contentsOf: newVotes)
                }
            case let .failure(error):
                print(error.localizedDescription)
            }
        }
    }
}

struct MyQuestionsScreen_Previews: PreviewProvider {
    static var previews: some View {
        MyQuestionsScreen(onSelectQuestion: { _ in })
    }
}
