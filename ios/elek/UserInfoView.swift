import SwiftUI

struct UserInfoView: View {
    let user: FeedItem.User

    var body: some View {
        // NavigationLink(destination: ProfileView(userId: user.id)) {
            HStack {
                AsyncImage(url: URL(string: user.profileImage ?? "")) { image in
                    image.resizable()
                } placeholder: {
                    Color.gray
                }
                .frame(width: 40, height: 40)
                .clipShape(Circle())
                Text(user.name)
                    .font(.headline)
            }
        // }
        // .buttonStyle(PlainButtonStyle())
    }
}
