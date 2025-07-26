import SwiftUI

struct FeedScreen: View {
    @StateObject private var viewModel = FeedViewModel()

    var body: some View {
        List(viewModel.feedItems) { item in
            VStack(alignment: .leading) {
                Text(item.type)
                    .font(.headline)
                Text(item.createdAt)
                    .font(.subheadline)
            }
            .onAppear {
                if self.viewModel.feedItems.last?.id == item.id {
                    self.viewModel.fetchFeed(before: item.id)
                }
            }
        }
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
