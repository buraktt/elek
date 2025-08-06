import SwiftUI

struct UserInfoView: View {
    let user: FeedItem.User
    let createdAt: String?

    var body: some View {
        // NavigationLink(destination: ProfileView(userId: user.id)) {
            HStack {
                ProfileImageView(imageUrl: user.profileImage, size: 40, useThumbnail: true)
                VStack(alignment: .leading) {
                    Text(user.name)
                        .font(.headline)
                    if let date = createdAt?.iso8601withFractionalSeconds {
                        Text(date.timeAgoDisplay())
                            .font(.caption)
                            .foregroundColor(.gray)
                    } else {
                        Text(createdAt ?? "")
                            .font(.caption)
                            .foregroundColor(.gray)
                    }

                }                    
            }
        // }
        // .buttonStyle(PlainButtonStyle())
    }
}


               