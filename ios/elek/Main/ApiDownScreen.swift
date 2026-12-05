import SwiftUI

struct ApiDownScreen: View {
    let retryAction: () -> Void

    var body: some View {
        VStack(spacing: ElekSpacing.xl) {
            ErrorView(imageName: "error", message: LocalizedStrings.ApiDown.message)
            RaisedButton(title: LocalizedStrings.Common.retry, backgroundColor: ElekColor.pink) {
                retryAction()
            }
            .padding(.horizontal, ElekSpacing.lg)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .elekCanvas()
    }
}

struct ApiDownScreen_Previews: PreviewProvider {
    static var previews: some View {
        ApiDownScreen(retryAction: {})
    }
}
