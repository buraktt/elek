import SwiftUI

struct UserInfoView: View {
    let user: FeedItem.User
    let createdAt: String?

    var body: some View {
        // NavigationLink(destination: ProfileView(userId: user.id)) {
            HStack {
                AsyncImage(url: getThumbnailURL(from: user.profileImage)) { image in
                    image.resizable()
                } placeholder: {
                    Color.gray
                }
                .frame(width: 40, height: 40)
                .clipShape(Circle())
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


               