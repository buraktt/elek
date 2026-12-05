import SwiftUI

/// Shared chrome of a feed row: the author line and the type pill on top, the item
/// specific content below, all on a pastel card (Android `FeedItemLayout`).
private struct FeedItemCard<Content: View>: View {
    let item: FeedItem
    let tagText: String
    let tagIcon: String
    let tagTone: Color
    @ViewBuilder let content: Content

    var body: some View {
        PastelCard(padding: ElekSpacing.lg) {
            HStack(spacing: ElekSpacing.sm) {
                if let user = item.users.first {
                    UserInfoView(user: user, createdAt: item.createdAt)
                }
                Spacer(minLength: ElekSpacing.sm)
                FeedTypeTagView(text: tagText, icon: tagIcon, backgroundColor: tagTone)
            }
            content
                .padding(.top, ElekSpacing.xs)
        }
    }
}

struct VoteFeedItemView: View {
    let item: FeedItem

    var body: some View {
        FeedItemCard(
            item: item,
            tagText: LocalizedStrings.Common.answer,
            tagIcon: "checkmark.rectangle",
            tagTone: ElekColor.blue
        ) {
            if let data = item.data, let questionId = item.question {
                NavigationLink(destination: QuestionScreen(questionId: questionId, embeddedInTab: false)) {
                    VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                        Text(data.question ?? "")
                            .font(.elekRowTitle)
                            .foregroundColor(ElekColor.ink)
                            .fixedSize(horizontal: false, vertical: true)
                        Text(data.choice ?? "")
                            .font(.elekBody)
                            .foregroundColor(ElekColor.inkSoft)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(PlainButtonStyle())
            }
        }
    }
}

struct FollowingFeedItemView: View {
    let item: FeedItem

    var body: some View {
        FeedItemCard(
            item: item,
            tagText: LocalizedStrings.Common.stalk,
            tagIcon: item.question != nil ? "magnifyingglass" : "person.crop.badge.magnifyingglass",
            tagTone: ElekColor.pink
        ) {
            if let questionId = item.question {
                if let data = item.data {
                    NavigationLink(destination: QuestionScreen(questionId: questionId, embeddedInTab: false)) {
                        Text(data.question ?? "")
                            .font(.elekRowTitle)
                            .foregroundColor(ElekColor.ink)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            } else {
                if let user = item.users.last {
                    NavigationLink(destination: ProfileView(userId: user.id)) {
                        Text(user.name)
                            .font(.elekRowTitle)
                            .foregroundColor(ElekColor.ink)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            }
        }
    }
}

struct BadgeFeedItemView: View {
    let item: FeedItem

    var body: some View {
        FeedItemCard(
            item: item,
            tagText: LocalizedStrings.Feed.earnedNewBadge,
            tagIcon: "seal",
            tagTone: ElekColor.lemon
        ) {
            if let meta = item.meta {
                Text(meta.badge ?? "")
                    .font(.elekRowTitle)
                    .foregroundColor(ElekColor.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }
}

struct CommentFeedItemView: View {
    let item: FeedItem

    var body: some View {
        FeedItemCard(
            item: item,
            tagText: LocalizedStrings.Common.comment,
            tagIcon: "message",
            tagTone: ElekColor.mint
        ) {
            if let data = item.data, let questionId = item.question {
                NavigationLink(destination: CommentsScreen(type: "question", parent: questionId, openedFromQuestionScreen: false)) {
                    VStack(alignment: .leading, spacing: ElekSpacing.xs) {
                        Text(data.question ?? "")
                            .font(.elekRowTitle)
                            .foregroundColor(ElekColor.ink)
                            .fixedSize(horizontal: false, vertical: true)
                        Text(data.comment ?? "")
                            .font(.elekBody)
                            .foregroundColor(ElekColor.inkSoft)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(PlainButtonStyle())
            }
        }
    }
}

struct FeedItemView: View {
    let item: FeedItem

    var body: some View {
        FeedItemCard(
            item: item,
            // Since type is a non-optional String, we can use it directly
            tagText: item.type,
            tagIcon: "list.bullet.rectangle",
            tagTone: ElekColor.lilac
        ) {
            if let questionId = item.question {
                NavigationLink(destination: QuestionScreen(questionId: questionId, embeddedInTab: false)) {
                    Text(item.data?.question ?? "")
                        .font(.elekRowTitle)
                        .foregroundColor(ElekColor.ink)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(PlainButtonStyle())
            } else {
                if let user = item.users.last {
                    NavigationLink(destination: ProfileView(userId: user.id)) {
                        Text(user.name)
                            .font(.elekRowTitle)
                            .foregroundColor(ElekColor.ink)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            }
        }
    }
}

struct FeedItemView_Previews: PreviewProvider {
    static var previews: some View {
        FeedItemView(item: FeedItem(id: "1", type: "vote", users: [], createdAt: "2023-01-01", question: nil, choice: nil, comment: nil, data: nil, meta: nil))
    }
}
