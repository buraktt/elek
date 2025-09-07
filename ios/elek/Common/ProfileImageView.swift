import SwiftUI

struct ProfileImageView: View {
    let imageUrl: String?
    let size: CGFloat
    var useThumbnail: Bool = false

    var body: some View {
        let url = useThumbnail ? getThumbnailURL(from: imageUrl) : URL(string: imageUrl ?? "")

        if let url = url, let imageUrl = imageUrl, !imageUrl.isEmpty {
            AsyncImage(url: url) { image in
                image.resizable()
            } placeholder: {
                Image(systemName: "person.circle.fill")
                    .resizable()
                    .foregroundColor(.teal)
            }
            .scaledToFill()
            .frame(width: size, height: size)
            .clipShape(Circle())
        } else {
            Image(systemName: "person.circle.fill")
                .resizable()
                .foregroundColor(.teal)
                .frame(width: size, height: size)
        }
    }
}
