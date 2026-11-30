import SwiftUI

struct MyQuestionsScreen: View {
    let onSelectQuestion: (String) -> Void
    @StateObject private var viewModel = MyQuestionsViewModel()
    @SwiftUI.Environment(\.presentationMode) var presentationMode

    var body: some View {
        NavigationView {
            VStack(spacing: 0) {
                ElekScreenHeader(title: LocalizedStrings.MyQuestions.myVotedQuestionsTitle, accent: ElekColor.pink) {
                    Button(action: {
                        presentationMode.wrappedValue.dismiss()
                    }) {
                        Image(systemName: "xmark")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(ElekColor.inkSoft)
                            .frame(width: 40, height: 40)
                    }
                }

                List(viewModel.votes) { vote in
                    Button(action: {
                        onSelectQuestion(vote.questionId)
                    }) {
                        VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                            Text(vote.question)
                                .font(.elekRowTitle)
                                .foregroundColor(ElekColor.ink)
                                .multilineTextAlignment(.leading)
                            Text(vote.choice)
                                .font(.elekCaption)
                                .foregroundColor(ElekColor.inkSoft)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.vertical, ElekSpacing.xs)
                    }
                    .listRowBackground(ElekColor.surface)
                    .listRowSeparator(.visible)
                    .onAppear {
                        if self.viewModel.votes.last?.id == vote.id {
                            self.viewModel.fetchMyVotedQuestions(before: vote.id)
                        }
                    }
                }
                .listStyle(.plain)
                .scrollContentBackground(.hidden)
            }
            .elekCanvas()
            // The header above carries the title; the bar only stays for the layout.
            .navigationBarHidden(true)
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
