import SwiftUI

class FeedViewModel: ObservableObject {
    @Published var feedItems: [FeedItem] = []
    private var isLoading = false
    private var canLoadMore = true

    @MainActor
    func refreshFeed() async {
        guard !isLoading else { return }
        isLoading = true

        let after = feedItems.first?.id

        await withCheckedContinuation { continuation in
            ApiService.shared.getFeed(after: after) { result in
                self.isLoading = false
                switch result {
                case .success(let newItems):
                    if !newItems.isEmpty {
                        self.feedItems.insert(contentsOf: newItems.reversed(), at: 0)
                    }
                case .failure(let error):
                    print(error.localizedDescription)
                }
                continuation.resume()
            }
        }
    }

    func fetchFeed(before: String? = nil) {
        guard !isLoading, canLoadMore else { return }
        isLoading = true

        ApiService.shared.getFeed(before: before) { result in
            self.isLoading = false
            switch result {
            case .success(let newItems):
                if newItems.isEmpty {
                    self.canLoadMore = false
                    return
                }
                if before == nil {
                    self.feedItems = newItems
                } else {
                    self.feedItems.append(contentsOf: newItems)
                }
            case .failure(let error):
                print(error.localizedDescription)
            }
        }
    }
}
