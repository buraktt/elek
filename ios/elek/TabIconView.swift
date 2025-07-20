import SwiftUI

struct TabIconView: View {
    let imageUrl: String?

    var body: some View {
        if let imageUrl = imageUrl {
            ProfileImageView(imageUrl: imageUrl)
                .frame(width: 24, height: 24)
                .clipShape(Circle())
        } else {
            Image(systemName: "person.circle")
                .resizable()
                .frame(width: 24, height: 24)
        }
    }
}
