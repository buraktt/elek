import SwiftUI

struct ErrorView: View {
    let imageName: String
    let message: String

    var body: some View {
        VStack(spacing: 20) {
            Image(imageName)
                .resizable()
                .scaledToFit()
                .frame(width: 200, height: 200)
            Text(message)
                .font(.elekMonoSmall)
                .fontWeight(.regular)
                .foregroundColor(ElekColor.inkSoft)
                .multilineTextAlignment(.center)
                .padding(.horizontal)
        }
    }
}
