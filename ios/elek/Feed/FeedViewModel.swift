import SwiftUI

class FeedViewModel: ObservableObject {
    @Published var feedItems: [FeedItem] = []
    @Published var newItemsCount: Int = 0
    @Published var scrollToId: String? = nil
    @Published var separatorId: String? = nil
    private var isLoading = false
    private var canLoadMore = true

    @MainActor
    func refreshFeed() async {
        guard !isLoading else { return }
        isLoading = true
        separatorId = nil

        let after = feedItems.first?.id

        await withCheckedContinuation { continuation in
            ApiService.shared.getFeed(after: after) { result in
                self.isLoading = false
                switch result {
                case let .success(newItems):
                    if !newItems.isEmpty {
                        self.feedItems.insert(contentsOf: newItems.reversed(), at: 0)
                        self.scrollToId = self.feedItems.first?.id
                        self.separatorId = self.feedItems[newItems.count - 1].id
                    }
                case let .failure(error):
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
            case let .success(newItems):
                if newItems.isEmpty {
                    // An empty first page must not stop later loads: the feed is
                    // empty until the user's first activity, and the screen loads
                    // again when it reappears. Only the end of the list stops paging.
                    if before != nil {
                        self.canLoadMore = false
                    }
                    return
                }
                if before == nil {
                    self.feedItems = newItems
                } else {
                    self.feedItems.append(contentsOf: newItems)
                }
            case let .failure(error):
                print(error.localizedDescription)
            }
        }
    }

    func fetchFeedCount() {
        let after = feedItems.first?.id
        ApiService.shared.getFeedCount(after: after) { result in
            switch result {
            case let .success(count):
                DispatchQueue.main.async {
                    self.newItemsCount = count
                }
            case let .failure(error):
                print("Failed to fetch feed count: \(error.localizedDescription)")
            }
        }
    }
}
