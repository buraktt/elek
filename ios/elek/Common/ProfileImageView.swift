import SwiftUI

struct ProfileImageView: View {
    let imageUrl: String?
    let size: CGFloat
    var useThumbnail: Bool = false
    /// Draws the pastel gradient ring around the picture (avatars in lists and profiles).
    var ring: Bool = false

    var body: some View {
        let url = useThumbnail ? getThumbnailURL(from: imageUrl) : URL(string: imageUrl ?? "")
        picture(url: url)
            .frame(width: size, height: size)
            .clipShape(Circle())
            .overlay {
                if ring {
                    ringStroke
                }
            }
    }

    @ViewBuilder
    private func picture(url: URL?) -> some View {
        if let url, let imageUrl, !imageUrl.isEmpty {
            AsyncImage(url: url) { image in
                image.resizable()
            } placeholder: {
                placeholder
            }
            .scaledToFill()
        } else {
            placeholder
        }
    }

    private var placeholder: some View {
        ZStack {
            Circle().fill(ElekColor.pinkMist)
            Image(systemName: "person.fill")
                .resizable()
                .scaledToFit()
                .padding(size * 0.28)
                .foregroundColor(ElekColor.pinkDeep.opacity(0.7))
        }
        .frame(width: size, height: size)
    }

    private var ringStroke: some View {
        Circle()
            .strokeBorder(ElekGradient.brand, lineWidth: max(2, size * 0.05))
    }
}
