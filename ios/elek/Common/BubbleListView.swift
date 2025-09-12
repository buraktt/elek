import SwiftUI

private let bubbleListTimeFormatter: DateFormatter = {
    let f = DateFormatter()
    f.dateFormat = "HH:mm"
    return f
}()

private let bubbleListDateIdFormatter: DateFormatter = {
    let f = DateFormatter()
    f.dateFormat = "yyyy.MM.dd"
    return f
}()

/// Reusable bubble-style inverted list view that handles sorting, visibility tracking,
/// date headers and load-more detection. Designed to be used for comments/messages
/// where newest items appear at the top but the ScrollView is inverted for natural
/// scrolling to the top for newest items.
struct BubbleListView<Item: BubbleListItem>: View {
    @Binding var items: [Item]
    @Binding var isLoading: Bool
    @Binding var canLoadMore: Bool
    @ObservedObject var userStore: UserStore
    let type: String
    let question: Question?
    // When true, never show user avatars or bubble tails (pure bubble-only UI)
    let bubbleOnly: Bool
    let onLoadMore: () -> Void

    @State private var visibleItemIds: Set<String> = []
    @State private var visibleDateHeaderIds: Set<String> = []
    @State private var sortedItems: [Item] = []

    // formatters are file-level constants to avoid static stored properties on generic types

    private var lastVisibleDate: Date? {
        let visible = sortedItems.filter { visibleItemIds.contains($0.id) }
        let maxItem = visible.max(by: { $1.getCreationDate() < $0.getCreationDate() })
        return maxItem?.getCreationDate()
    }

    private var lastVisibleDateId: String? {
        guard let lastVisibleDate = lastVisibleDate else { return nil }
        return bubbleListDateIdFormatter.string(from: lastVisibleDate)
    }

    var body: some View {
        ZStack(alignment: .top) {
            if let lastVisibleDateId = lastVisibleDateId, !visibleDateHeaderIds.contains(lastVisibleDateId) {
                HeaderView(text: lastVisibleDate?.timeAgoDisplay() ?? "", isFlipped: false, id: lastVisibleDateId)
                    .zIndex(1)
            }

            GeometryReader { geometry in
                ScrollView {
                    LazyVStack {
                        if isLoading && sortedItems.isEmpty {
                            ProgressView()
                                .padding()
                        } else if sortedItems.isEmpty {
                            Text("No items yet")
                                .foregroundColor(.gray)
                                .padding()
                        } else {
                            ForEach(Array(sortedItems.enumerated()), id: \.element.id) { (index, item) in
                                let isCurrentUser = item.authorId == userStore.user?.id
                                // If bubbleOnly is enabled, never show avatars or tails.
                                let showAvatarAndTail = !bubbleOnly && shouldShowAvatarAndTail(for: index)
                                let showHighlight = shouldShowChoice(for: index)

                                VStack(alignment: item.authorId == userStore.user?.id ? .trailing : .leading) {
                                    HStack(alignment: .bottom, spacing: 8) {
                                        if !isCurrentUser {
                                            if showAvatarAndTail {
                                                NavigationLink(destination: ProfileView(userId: item.authorId)) {
                                                    ProfileImageView(imageUrl: item.profileImageUrl, size: 30, useThumbnail: true)
                                                }
                                                .buttonStyle(PlainButtonStyle())
                                            } else {
                                                if !bubbleOnly {
                                                    Spacer().frame(width: 30)
                                                }
                                                // when bubbleOnly is true, don't reserve space for the avatar
                                            }
                                        }

                                        let highlightedChoice = (type == "question") ? (item.choiceId.flatMap { choiceId in
                                            question?.choices.first(where: { $0.id == choiceId })?.text
                                        }) : nil

                                        MessageBubble(
                                            username: item.displayName,
                                            highlight: highlightedChoice,
                                            text: item.textContent,
                                            isCurrentUser: isCurrentUser,
                                            font: .body,
                                            time: bubbleListTimeFormatter.string(from: item.getCreationDate()),
                                            showTail: showAvatarAndTail,
                                            showHighlight: showHighlight
                                        )

                                        if isCurrentUser {
                                            if showAvatarAndTail {
                                                NavigationLink(destination: ProfileView(userId: item.authorId)) {
                                                    ProfileImageView(imageUrl: item.profileImageUrl, size: 30, useThumbnail: true)
                                                }
                                                .buttonStyle(PlainButtonStyle())
                                            } else {
                                                if !bubbleOnly {
                                                    Spacer().frame(width: 30)
                                                }
                                                // when bubbleOnly is true, don't reserve space for the avatar
                                            }
                                        }
                                    }
                                    .frame(maxWidth: .infinity, alignment: isCurrentUser ? .trailing : .leading)
                                }
                                .padding(.horizontal, 8)
                                .rotationEffect(.degrees(180))
                                .scaleEffect(x: -1, y: 1, anchor: .center)
                                .onAppear {
                                    if !sortedItems.isEmpty {
                                        if sortedItems.count > 3 && item.id == sortedItems[sortedItems.count - 3].id {
                                            onLoadMore()
                                        }
                                    }
                                }
                                .onAppear {
                                    visibleItemIds.insert(item.id)
                                }
                                .onDisappear {
                                    visibleItemIds.remove(item.id)
                                }

                                if shouldShowDateHeader(for: index) {
                                    let dateId = bubbleListDateIdFormatter.string(from: item.getCreationDate())
                                    HeaderView(text: item.getCreationDate().timeAgoDisplay(), id: dateId)
                                        .onAppear {
                                            visibleDateHeaderIds.insert(dateId)
                                        }
                                        .onDisappear {
                                            visibleDateHeaderIds.remove(dateId)
                                        }
                                }
                            }
                        }
                    }
                    .background(GeometryReader {
                        Color.clear.preference(key: ScrollOffsetPreferenceKey.self, value: $0.frame(in: .named("scroll")).minY)
                    })
                    .padding(.vertical, 20)

                    if isLoading {
                        ProgressView()
                            .padding()
                            .rotationEffect(.degrees(180))
                            .scaleEffect(x: -1, y: 1, anchor: .center)
                    }
                }
                .coordinateSpace(name: "scroll")
                .onPreferenceChange(ScrollOffsetPreferenceKey.self) { value in
                    if value > 100 && !isLoading && canLoadMore {
                        onLoadMore()
                    }
                }
            }
            .rotationEffect(.degrees(180))
            .scaleEffect(x: -1, y: 1, anchor: .center)
        }
        .onAppear {
            // initialize sorted items on first appearance
            sortedItems = items.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
        }
        // Observe id list changes instead of the full array to avoid requiring Item: Equatable
        .onChange(of: items.map { $0.id }) { _ in
            sortedItems = items.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
        }
    }

    // MARK: - Helpers
    private func shouldShowDateHeader(for index: Int) -> Bool {
        guard index < sortedItems.count else { return false }

        let current = sortedItems[index]

        if index == sortedItems.count - 1 { return true }

        let previousInDisplay = sortedItems[index + 1]
        return !Calendar.current.isDate(current.getCreationDate(), inSameDayAs: previousInDisplay.getCreationDate())
    }

    private func shouldShowAvatarAndTail(for index: Int) -> Bool {
        guard index < sortedItems.count else { return true }

        let current = sortedItems[index]
        if index == 0 { return true }

        let previous = sortedItems[index - 1]
        return current.authorId != previous.authorId ||
        !Calendar.current.isDate(current.getCreationDate(), inSameDayAs: previous.getCreationDate())
    }

    private func shouldShowChoice(for index: Int) -> Bool {
        guard index < sortedItems.count else { return true }

        let current = sortedItems[index]
        if index == sortedItems.count - 1 { return true }

        let next = sortedItems[index + 1]
        return current.authorId != next.authorId ||
        !Calendar.current.isDate(current.getCreationDate(), inSameDayAs: next.getCreationDate())
    }
}
