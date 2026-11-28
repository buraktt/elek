import SwiftUI

struct FeedTypeTagView: View {
    let text: String
    let icon: String?
    let backgroundColor: Color

    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: icon ?? "star.fill")
                .foregroundColor(.white)
            Text(text)
                .font(.subheadline)
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .background(backgroundColor)
        .cornerRadius(8)
    }
}

