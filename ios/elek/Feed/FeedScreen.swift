import SwiftUI

struct FeedScreen: View {
    @StateObject private var viewModel = FeedViewModel()
    @State private var hasAppeared = false

    var body: some View {
        ZStack {
            ScrollViewReader { proxy in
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
                    .id(item.id)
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
                    if hasAppeared && !viewModel.feedItems.isEmpty {
                        viewModel.fetchFeedCount()
                    }
                    hasAppeared = true
                }
                .refreshable {
                    await viewModel.refreshFeed()
                }
                .onChange(of: viewModel.scrollToId) { id in
                    if let id = id {
                        proxy.scrollTo(id, anchor: .top)
                        viewModel.scrollToId = nil
                    }
                }
            }

            if viewModel.newItemsCount > 0 {
                VStack {
                    HStack {
                        Spacer()
                        Button(action: {
                            Task {
                                await viewModel.refreshFeed()
                                viewModel.newItemsCount = 0
                            }
                        }) {
                            Text("\(viewModel.newItemsCount) new items")
                                .padding()
                                .background(Color.blue)
                                .foregroundColor(.white)
                                .cornerRadius(8)
                        }
                        .padding()
                    }
                    Spacer()
                }
            }
        }
    }
}

struct FeedScreen_Previews: PreviewProvider {
    static var previews: some View {
        FeedScreen()
    }
}
