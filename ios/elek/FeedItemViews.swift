import SwiftUI

struct VoteFeedItemView: View {
    let item: FeedItem

    var body: some View {
        VStack(alignment: .leading) {
            HStack {
                if let user = item.users.first {
                    UserInfoView(user: user, createdAt: item.createdAt)
                }
                Spacer()
                FeedTypeTagView(text: LocalizedStrings.Feed.votedOn, icon: "checkmark.rectangle", backgroundColor: Color.blue.opacity(0.3))
            }
            .padding(.vertical, 16)
            .padding(.horizontal, 16)
            if let data = item.data, let questionId = item.question {
                NavigationLink(destination: QuestionScreen(questionId: questionId)) {
                    VStack(alignment: .leading) {
                    Text(data.question ?? "")
                        .font(.headline)
                    Text(data.choice ?? "")
                        .font(.subheadline)
                    }
                }
                .buttonStyle(PlainButtonStyle())
            }
        }
    }
}

struct FollowingFeedItemView: View {
    let item: FeedItem

    var body: some View {
        VStack(alignment: .leading) {
            HStack {
                if let user = item.users.first {
                    UserInfoView(user: user, createdAt: item.createdAt)
                }
                Spacer()
                if let questionId = item.question {
                    FeedTypeTagView(text: LocalizedStrings.Feed.startedFollowingQuestion, icon: "magnifyingglass", backgroundColor: Color.red.opacity(0.5))
                } else {
                    FeedTypeTagView(text: LocalizedStrings.Feed.startedFollowingUser, icon: "person.crop.badge.magnifyingglass", backgroundColor: Color.red.opacity(0.5))
                }
            }
            .padding(.vertical, 16)
            .padding(.horizontal, 16)
            if let questionId = item.question {
                if let data = item.data {
                    NavigationLink(destination: QuestionScreen(questionId: questionId)) {
                        Text(data.question ?? "")
                            .font(.headline)
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            } else {
                if let user = item.users.last {
                    NavigationLink(destination: ProfileView(userId: user.id)) {
                        Text(user.name)
                            .font(.headline)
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
        VStack(alignment: .leading) {
            HStack {
                if let user = item.users.first {
                    UserInfoView(user: user, createdAt: item.createdAt)
                }
                Spacer()
                FeedTypeTagView(text: LocalizedStrings.Feed.earnedNewBadge, icon: "seal", backgroundColor: Color.purple.opacity(0.5))
            }
            .padding(.vertical, 16)
            .padding(.horizontal, 16)
            if let meta = item.meta {
                Text(meta.badge ?? "")
                    .font(.headline)
            }
        }
    }
}

struct CommentFeedItemView: View {
    let item: FeedItem

    var body: some View {
        VStack(alignment: .leading) {
            HStack {
                if let user = item.users.first {
                    UserInfoView(user: user, createdAt: item.createdAt)
                }
                Spacer()
                FeedTypeTagView(text: LocalizedStrings.Feed.commentedOn, icon: "message", backgroundColor: Color.gray.opacity(0.5))
            }
            .padding(.vertical, 16)
            .padding(.horizontal, 16)

            if let data = item.data, let questionId = item.question {
                NavigationLink(destination: CommentsScreen(type: "question", parent: questionId)) {
                    VStack(alignment: .leading) {
                        Text(data.question ?? "")
                            .font(.headline)
                        Text(data.comment ?? "")
                            .font(.subheadline)
                    }
                }
                .buttonStyle(PlainButtonStyle())
            }
        }
    }
}
