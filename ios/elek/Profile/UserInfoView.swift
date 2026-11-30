import SwiftUI

struct UserInfoView: View {
    let user: FeedItem.User
    let createdAt: String?

    var body: some View {
        // NavigationLink(destination: ProfileView(userId: user.id)) {
        HStack(spacing: ElekSpacing.sm) {
            ProfileImageView(imageUrl: user.profileImage, size: 40, useThumbnail: true, ring: true)
            VStack(alignment: .leading, spacing: 2) {
                Text(user.name)
                    .font(.elekBody)
                    .fontWeight(.semibold)
                    .foregroundColor(ElekColor.ink)
                if let date = createdAt?.iso8601withFractionalSeconds {
                    Text(date.timeAgoDisplay())
                        .font(.elekMonoSmall)
                        .foregroundColor(ElekColor.inkSoft)
                } else {
                    Text(createdAt ?? "")
                        .font(.elekMonoSmall)
                        .foregroundColor(ElekColor.inkSoft)
                }
            }
        }
        // }
        // .buttonStyle(PlainButtonStyle())
    }
}
