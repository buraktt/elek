import SwiftUI

struct CommentsScreen: View {
    let type: String
    let parent: String

    @State private var comments: [Comment] = []
    @State private var errorMessage: String?
    @State private var isLoading = false
    @State private var canLoadMore = true

    var body: some View {
        VStack {
            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            } else {
                List(comments) { comment in
                    VStack(alignment: .leading) {
                        Text(comment.text)
                            .font(.body)
                        HStack {
                            Text(comment.createdBy)
                                .font(.caption)
                                .foregroundColor(.gray)
                            Spacer()
                            Image(systemName: "hand.thumbsup.fill")
                            Text("\(comment.likes)")
                            Image(systemName: "hand.thumbsdown.fill")
                            Text("\(comment.dislikes)")
                        }
                    }
                    .onAppear {
                        if self.canLoadMore && !self.isLoading && comment.id == self.comments.last?.id {
                            loadComments()
                        }
                    }
                }
                if isLoading {
                    ProgressView()
                }
            }
        }
        .onAppear(perform: loadComments)
        .navigationTitle("Comments")
    }

    private func loadComments() {
        guard !isLoading else { return }
        isLoading = true

        ApiService.shared.getComments(type: type, parent: parent, before: comments.last?.id) { result in
            isLoading = false
            switch result {
            case .success(let newComments):
                if newComments.isEmpty {
                    canLoadMore = false
                } else {
                    comments.append(contentsOf: newComments)
                }
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }
}
