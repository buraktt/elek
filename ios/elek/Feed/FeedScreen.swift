import SwiftUI

struct FeedScreen: View {
    @StateObject private var viewModel = FeedViewModel()
    @State private var hasAppeared = false

    var body: some View {
        NavigationView {
            ZStack {
                VStack(spacing: 0) {
                    ElekScreenHeader(title: LocalizedStrings.Home.homeTab, accent: ElekColor.pink)

                    if viewModel.feedItems.isEmpty {
                        emptyFeed
                    } else {
                        feedList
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
                                Text(String(format: LocalizedStrings.Feed.newItems, viewModel.newItemsCount))
                                    .font(.elekButton)
                                    .foregroundColor(ElekColor.ink)
                                    .padding(.horizontal, ElekSpacing.lg)
                                    .padding(.vertical, ElekSpacing.md)
                                    .background(Capsule().fill(ElekColor.pink))
                            }
                            .padding()
                        }
                        Spacer()
                    }
                }
            }
            .elekCanvas()
            // Tab root: the oversized ElekScreenHeader is the only title.
            .navigationBarHidden(true)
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

    /// Empty feed: faint illustration on the canvas, no card.
    private var emptyFeed: some View {
        VStack(spacing: ElekSpacing.md) {
            Image(systemName: "wind")
                .resizable()
                .scaledToFit()
                .frame(width: 100, height: 100)
                .foregroundColor(ElekColor.inkFaint)
            Text(LocalizedStrings.Warnings.noFeedItems)
                .font(.elekHeadline)
                .foregroundColor(ElekColor.inkSoft)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var feedList: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(spacing: ElekSpacing.md) {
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
                                    .font(.elekBody)
                                    .foregroundColor(ElekColor.inkSoft)
                            }
                        }
                        .id(item.id)
                        .onAppear {
                            if self.viewModel.feedItems.last?.id == item.id {
                                self.viewModel.fetchFeed(before: item.id)
                            }
                        }

                        if item.id == viewModel.separatorId {
                            olderItemsSeparator
                        }
                    }
                }
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.vertical, ElekSpacing.md)
            }
            .scrollContentBackground(.hidden)
            .onChange(of: viewModel.scrollToId) { _, newValue in
                if let id = newValue {
                    proxy.scrollTo(id, anchor: .top)
                    viewModel.scrollToId = nil
                }
            }
        }
    }

    /// Divider between the freshly refreshed items and the older ones.
    private var olderItemsSeparator: some View {
        HStack {
            Rectangle()
                .fill(ElekColor.hairline)
                .frame(height: 1)
                .frame(maxWidth: .infinity)
            HStack(spacing: ElekSpacing.xs) {
                Text("eskiler")
                Image(systemName: "chevron.down")
            }
            .font(.elekCaption)
            .foregroundColor(ElekColor.inkSoft)
            .padding(.horizontal, ElekSpacing.sm)
            Rectangle()
                .fill(ElekColor.hairline)
                .frame(height: 1)
                .frame(maxWidth: .infinity)
        }
        .padding(.horizontal, ElekSpacing.lg)
    }
}

struct FeedScreen_Previews: PreviewProvider {
    static var previews: some View {
        FeedScreen()
    }
}
