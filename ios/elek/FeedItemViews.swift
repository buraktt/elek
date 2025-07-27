import SwiftUI

struct VoteFeedItemView: View {
    let item: FeedItem

    var body: some View {
        VStack(alignment: .leading) {
            HStack {
                if let user = item.users.first {
                    UserInfoView(user: user)
                }
                Spacer()
                if let date = item.createdAt.iso8601withFractionalSeconds {
                    Text(date.timeAgoDisplay())
                        .font(.caption)
                        .foregroundColor(.gray)
                } else {
                    Text(item.createdAt)
                        .font(.caption)
                        .foregroundColor(.gray)
                }
            }
            Text(LocalizedStrings.Feed.votedOn)
                .font(.subheadline)
                .padding(.horizontal, 8)
                .padding(.vertical, 4)
                .background(Color.gray.opacity(0.2))
                .cornerRadius(8)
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
                    UserInfoView(user: user)
                }
                Spacer()
                if let date = item.createdAt.iso8601withFractionalSeconds {
                    Text(date.timeAgoDisplay())
                        .font(.caption)
                        .foregroundColor(.gray)
                } else {
                    Text(item.createdAt)
                        .font(.caption)
                        .foregroundColor(.gray)
                }
            }
            if let questionId = item.question {
                Text(LocalizedStrings.Feed.startedFollowingQuestion)
                    .font(.subheadline)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Color.gray.opacity(0.2))
                    .cornerRadius(8)
                if let data = item.data {
                    NavigationLink(destination: QuestionScreen(questionId: questionId)) {
                        Text(data.question ?? "")
                            .font(.headline)
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            } else {
                Text(LocalizedStrings.Feed.startedFollowingUser)
                    .font(.subheadline)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Color.gray.opacity(0.2))
                    .cornerRadius(8)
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
                    UserInfoView(user: user)
                }
                Spacer()
                if let date = item.createdAt.iso8601withFractionalSeconds {
                    Text(date.timeAgoDisplay())
                        .font(.caption)
                        .foregroundColor(.gray)
                } else {
                    Text(item.createdAt)
                        .font(.caption)
                        .foregroundColor(.gray)
                }
            }
            Text(LocalizedStrings.Feed.earnedNewBadge)
                .font(.subheadline)
                .padding(.horizontal, 8)
                .padding(.vertical, 4)
                .background(Color.gray.opacity(0.2))
                .cornerRadius(8)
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
                    UserInfoView(user: user)
                }
                Spacer()
                if let date = item.createdAt.iso8601withFractionalSeconds {
                    Text(date.timeAgoDisplay())
                        .font(.caption)
                        .foregroundColor(.gray)
                } else {
                    Text(item.createdAt)
                        .font(.caption)
                        .foregroundColor(.gray)
                }
            }
            Text(LocalizedStrings.Feed.commentedOn)
                .font(.subheadline)
                .padding(.horizontal, 8)
                .padding(.vertical, 4)
                .background(Color.gray.opacity(0.2))
                .cornerRadius(8)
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
