import SwiftUI

struct ApiDownScreen: View {
    let retryAction: () -> Void

    var body: some View {
        VStack {
            ErrorView(imageName: "error", message: "Could not connect to the server.")
            Button(action: retryAction) {
                Text("Retry")
                    .font(.headline)
                    .foregroundColor(.white)
                    .padding()
                    .frame(maxWidth: .infinity)
                    .background(Color.blue)
                    .cornerRadius(10)
            }
            .padding(.horizontal)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.white)
        // .edgesIgnoringSafeArea(.all)
    }
}

struct ApiDownScreen_Previews: PreviewProvider {
    static var previews: some View {
        ApiDownScreen(retryAction: {})
    }
}
