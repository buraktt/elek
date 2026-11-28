import SwiftUI

struct FeedScreen: View {
    @StateObject private var viewModel = FeedViewModel()
    @State private var hasAppeared = false

    var body: some View {
        NavigationView {
            ZStack {
                if viewModel.feedItems.isEmpty {
                    VStack {
                        Image(systemName: "wind")
                            .resizable()
                            .scaledToFit()
                            .frame(width: 100, height: 100)
                            .foregroundColor(.gray)
                        Text(LocalizedStrings.Warnings.noFeedItems)
                            .font(.headline)
                            .foregroundColor(.gray)
                    }
                } else {
                    ScrollViewReader { proxy in
                        ScrollView {
                            LazyVStack {
                                ForEach(viewModel.feedItems) { item in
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
                                    .id(item.id)
                                    .onAppear {
                                        if self.viewModel.feedItems.last?.id == item.id {
                                            self.viewModel.fetchFeed(before: item.id)
                                        }
                                    }
                                    
                                    if item.id == viewModel.separatorId {
                                        HStack {
                                            Rectangle()
                                                .fill(Color.gray.opacity(0.3))
                                                .frame(height: 1)
                                                .frame(maxWidth: .infinity)
                                            HStack(spacing: 4) {
                                                Text("eskiler")
                                                Image(systemName: "chevron.down")
                                            }
                                            .font(.caption)
                                            .foregroundColor(.gray)
                                            .padding(.horizontal, 8)
                                            Rectangle()
                                                .fill(Color.gray.opacity(0.3))
                                                .frame(height: 1)
                                                .frame(maxWidth: .infinity)
                                        }
                                        .padding(.horizontal)
                                    }
                                }
                            }
                        }
                        .scrollContentBackground(.hidden)
                        .onChange(of: viewModel.scrollToId) { oldValue, newValue in
                            if let id = newValue {
                                proxy.scrollTo(id, anchor: .top)
                                viewModel.scrollToId = nil
                            }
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
            .background(Color(UIColor.systemBackground))
            .navigationTitle(LocalizedStrings.Feed.feedTitle)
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
                viewModel.newItemsCount = 0
            }
        }
    }
}

struct FeedScreen_Previews: PreviewProvider {
    static var previews: some View {
        FeedScreen()
    }
}
