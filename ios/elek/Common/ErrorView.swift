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
                .font(.system(size: 11))
                .fontDesign(.monospaced)
                .fontWeight(.regular)
                .multilineTextAlignment(.center)
                .padding(.horizontal)
        }
    }
}
