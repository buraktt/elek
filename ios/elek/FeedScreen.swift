import SwiftUI

struct FeedScreen: View {
    @StateObject private var viewModel = FeedViewModel()

    var body: some View {
        List(viewModel.feedItems) { item in
            Group {
                switch item.type {
                case "vote":
                    VoteFeedItemView(item: item)
                case "following":
                    FollowingFeedItemView(item: item)
                case "badge":
                    BadgeFeedItemView(item: item)
                case "comment":
                    CommentFeedItemView(item: item)
                default:
                    Text("Unknown item type")
                }
            } 
            .listRowInsets(EdgeInsets())
            .onAppear {
                if self.viewModel.feedItems.last?.id == item.id {
                    self.viewModel.fetchFeed(before: item.id)
                }
            }
        }
        .listStyle(PlainListStyle())
        .navigationTitle("Feed")
        .onAppear {
            if viewModel.feedItems.isEmpty {
                viewModel.fetchFeed()
            }
        }
        .refreshable {
            await viewModel.refreshFeed()
        }
    }
}

struct FeedScreen_Previews: PreviewProvider {
    static var previews: some View {
        FeedScreen()
    }
}
