import SwiftUI

private let bubbleListTimeFormatter: DateFormatter = {
    let f = DateFormatter()
    f.dateFormat = "HH:mm"
    f.locale = Locale(identifier: "tr_TR")
    return f
}()

private let bubbleListDateIdFormatter: DateFormatter = {
    let f = DateFormatter()
    f.dateFormat = "yyyy.MM.dd"
    f.locale = Locale(identifier: "tr_TR")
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
    // Closure delegated from the caller to decide whether to show the choice/highlight
    let shouldShowHighlight: (Int, [Item]) -> Bool
    // Optional closure that returns a custom highlight view for a given item index and
    // the items array. If nil, no highlight view will be rendered.
    let highlightViewProvider: ((Int, [Item]) -> AnyView?)?
    // Optional callback when the user wants to reply to an item (e.g. long-press "Reply")
    let onReply: ((Item) -> Void)?

    @State private var visibleItemIds: Set<String> = []
    @State private var visibleDateHeaderIds: Set<String> = []
    @State private var sortedItems: [Item] = []
    // Track which item is being pressed to show a blurred overlay + highlight
    @State private var contextOverlayItem: Item? = nil
    @State private var isShowingContextOverlay: Bool = false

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
                    .padding(.top, 8)
            }

            GeometryReader { _ in
                ScrollView {
                    LazyVStack {
                        if isLoading && sortedItems.isEmpty {
                            ProgressView()
                                .tint(ElekColor.pinkDeep)
                                .padding()
                        } else if sortedItems.isEmpty {
                            Text(LocalizedStrings.Common.noItemsYet)
                                .font(.elekBody)
                                .foregroundColor(ElekColor.inkFaint)
                                .padding()
                                // counter the parent inverted ScrollView so the text is upright
                                .rotationEffect(.degrees(180))
                                .scaleEffect(x: -1, y: 1, anchor: .center)
                        } else {
                            ForEach(Array(sortedItems.enumerated()), id: \.element.id) { index, item in
                                rowView(index: index, item: item)
                            }
                        }
                    }
                    .background(GeometryReader {
                        Color.clear.preference(key: ScrollOffsetPreferenceKey.self, value: $0.frame(in: .named("scroll")).minY)
                    })
                    .padding(.vertical, 10)

                    if isLoading {
                        ProgressView()
                            .tint(ElekColor.pinkDeep)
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

        // Full screen overlay shown while long-press is active. It blurs/dims the
        // background and shows only the selected item (unrotated) in the center.
        .overlay(
            Group {
                if isShowingContextOverlay, let overlayItem = contextOverlayItem {
                    ZStack {
                        // Use a material blur + dim so the background content is subdued
                        Rectangle()
                            .fill(.ultraThinMaterial)
                            .ignoresSafeArea()

                        ElekColor.ink.opacity(0.25)
                            .ignoresSafeArea()

                        // Render a focused copy of the selected item (untransformed)
                        VStack(spacing: ElekSpacing.lg) {
                            // Reuse the rowView rendering for the selected item but keep
                            // it unrotated so it appears upright and highlighted.
                            rowViewForOverlay(item: overlayItem)
                                .padding(ElekSpacing.lg)
                                .background(
                                    RoundedRectangle(cornerRadius: ElekRadius.card)
                                        .fill(ElekColor.surface)
                                        .overlay(
                                            RoundedRectangle(cornerRadius: ElekRadius.card)
                                                .stroke(ElekColor.hairline, lineWidth: 1)
                                        )
                                )
                                .shadow(color: ElekColor.ink.opacity(0.15), radius: 10)

                            HStack(spacing: ElekSpacing.lg) {
                                if onReply != nil {
                                    Button(action: {
                                        onReply?(overlayItem)
                                        withAnimation {
                                            isShowingContextOverlay = false
                                            contextOverlayItem = nil
                                        }
                                    }) {
                                        Label("Reply", systemImage: "arrowshape.turn.up.left")
                                            .font(.elekButton)
                                            .foregroundColor(ElekColor.ink)
                                            .frame(minWidth: 88)
                                            .padding(.vertical, ElekSpacing.sm)
                                            .background(
                                                RoundedRectangle(cornerRadius: ElekRadius.button)
                                                    .fill(ElekColor.pink)
                                            )
                                    }
                                    .buttonStyle(PlainButtonStyle())
                                }

                                Button(action: {
                                    withAnimation {
                                        isShowingContextOverlay = false
                                        contextOverlayItem = nil
                                    }
                                }) {
                                    Text("Cancel")
                                        .font(.elekButton)
                                        .foregroundColor(ElekColor.ink)
                                        .frame(minWidth: 88)
                                        .padding(.vertical, ElekSpacing.sm)
                                        .background(
                                            RoundedRectangle(cornerRadius: ElekRadius.button)
                                                .fill(ElekColor.surfaceMuted)
                                                .overlay(
                                                    RoundedRectangle(cornerRadius: ElekRadius.button)
                                                        .stroke(ElekColor.hairline, lineWidth: 1)
                                                )
                                        )
                                }
                                .buttonStyle(PlainButtonStyle())
                            }
                        }
                        .padding(.horizontal, ElekSpacing.lg)
                    }
                    .transition(.opacity)
                    .onTapGesture {
                        // Dismiss overlay when tapping outside
                        withAnimation {
                            isShowingContextOverlay = false
                            contextOverlayItem = nil
                        }
                    }
                }
            }
        )
        .onAppear {
            // initialize sorted items on first appearance
            sortedItems = items.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
        }
        // Observe id list changes instead of the full array to avoid requiring Item: Equatable
        .onChange(of: items.map { $0.id }) { _, _ in
            sortedItems = items.sorted(by: { $0.getCreationDate() > $1.getCreationDate() })
        }
    }

    // MARK: - Helpers

    private func shouldShowDateHeader(for index: Int) -> Bool {
        guard index < sortedItems.count else { return false }

        let current = sortedItems[index]

        if index == sortedItems.count - 1 {
            return true
        }

        let previousInDisplay = sortedItems[index + 1]
        return !Calendar.current.isDate(current.getCreationDate(), inSameDayAs: previousInDisplay.getCreationDate())
    }

    private func shouldShowAvatarAndTail(for index: Int) -> Bool {
        guard index < sortedItems.count else { return true }

        let current = sortedItems[index]
        if index == 0 {
            return true
        }

        let previous = sortedItems[index - 1]
        return current.authorId != previous.authorId ||
            !Calendar.current.isDate(current.getCreationDate(), inSameDayAs: previous.getCreationDate())
    }

    // Note: shouldShowHighlight is provided by the caller (e.g. CommentsScreen)
}

extension BubbleListView {
    /// Compute the optional highlight AnyView for a specific item index.
    private func computeHighlightView(for index: Int, item: Item, isCurrentUser: Bool) -> AnyView? {
        if let provider = highlightViewProvider {
            return provider(index, sortedItems)
        }

        if type == "question", let choiceId = item.choiceId,
           let text = question?.choices.first(where: { $0.id == choiceId })?.text
        {
            return AnyView(
                Text(text)
                    .font(.elekCaption.weight(.semibold))
                    .foregroundColor(ElekColor.ink)
                    .padding(.horizontal, ElekSpacing.sm)
                    .padding(.vertical, ElekSpacing.xs)
                    .fixedSize(horizontal: false, vertical: true)
                    .background(
                        Capsule()
                            .fill(isCurrentUser ? ElekColor.pinkSoft : ElekColor.blueMist)
                    )
            )
        }

        return nil
    }

    @ViewBuilder
    private func rowView(index: Int, item: Item) -> some View {
        let isCurrentUser = item.authorId == userStore.user?.id
        let showAvatarAndTail = !bubbleOnly && shouldShowAvatarAndTail(for: index)
        let showHighlight = shouldShowHighlight(index, sortedItems)
        let highlightView = computeHighlightView(for: index, item: item, isCurrentUser: isCurrentUser)

        // Build the base (untransformed) bubble content. We'll use this as an
        // invisible overlay target for contextMenu so menus are presented in the
        // correct device coordinate space (not affected by our inverted transforms).
        let baseContent = VStack(alignment: item.authorId == userStore.user?.id ? .trailing : .leading) {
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

                MessageBubble(
                    username: item.displayName,
                    highlightView: highlightView,
                    text: item.textContent,
                    isCurrentUser: isCurrentUser,
                    font: .elekBody,
                    time: bubbleListTimeFormatter.string(from: item.getCreationDate()),
                    showTail: showAvatarAndTail,
                    showHighlight: showHighlight,
                    currentUserColor: ElekColor.pink,
                    otherUserColor: ElekColor.blueSoft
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

        // Apply the visual inversion to this copy so the list remains inverted but
        // the contextMenu anchor (baseContent) stays untransformed.
        let displayedContent = baseContent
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

        // When we have a reply action, overlay an invisible, untransformed copy of
        // the content and attach the contextMenu and long-press gesture to that copy.
        // Placing it above the rotated visual ensures it receives the long-press
        // gesture while the user still sees the inverted UI.
        if onReply != nil {
            ZStack {
                displayedContent

                baseContent
                    .opacity(0.001) // keep it non-zero so hit-testing works reliably
                    .contentShape(Rectangle())
                    .onLongPressGesture(minimumDuration: 0.35) {
                        // show the full-screen blurred overlay with the selected item
                        withAnimation(.easeInOut) {
                            contextOverlayItem = item
                            isShowingContextOverlay = true
                        }
                    }
            }
        } else {
            displayedContent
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

// (date logic delegated to Date.timeAgoDisplay())

extension BubbleListView {
    /// Render a centered, untransformed view for the overlay when a message is
    /// long-pressed. This uses the same visual components but keeps them upright.
    @ViewBuilder
    private func rowViewForOverlay(item: Item) -> some View {
        let isCurrentUser = item.authorId == userStore.user?.id
        let showAvatarAndTail = !bubbleOnly && shouldShowAvatarAndTail(for: sortedItems.firstIndex(where: { $0.id == item.id }) ?? 0)
        let highlightView = computeHighlightView(for: sortedItems.firstIndex(where: { $0.id == item.id }) ?? 0, item: item, isCurrentUser: isCurrentUser)

        HStack(alignment: .bottom, spacing: 8) {
            if !isCurrentUser {
                if showAvatarAndTail {
                    ProfileImageView(imageUrl: item.profileImageUrl, size: 40, useThumbnail: true)
                }
            }

            MessageBubble(
                username: item.displayName,
                highlightView: highlightView,
                text: item.textContent,
                isCurrentUser: isCurrentUser,
                font: .elekBody,
                time: bubbleListTimeFormatter.string(from: item.getCreationDate()),
                showTail: showAvatarAndTail,
                showHighlight: shouldShowHighlight(sortedItems.firstIndex(where: { $0.id == item.id }) ?? 0, sortedItems),
                currentUserColor: ElekColor.pink,
                otherUserColor: ElekColor.blueSoft
            )

            if isCurrentUser {
                if showAvatarAndTail {
                    ProfileImageView(imageUrl: item.profileImageUrl, size: 40, useThumbnail: true)
                }
            }
        }
        .frame(maxWidth: .infinity)
    }
}
