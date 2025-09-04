import SwiftUI
import GoogleSignIn

struct DeleteAccountScreen: View {
    @SwiftUI.Environment(\.presentationMode) var presentationMode
    @State private var showConfirmation = false
    @State private var isLoading = false
    @State private var errorMessage: String?
    var onLogout: () -> Void

    var body: some View {
        VStack(spacing: 20) {
            Text(LocalizedStrings.DeleteAccount.deleteAccountScreenTitle)
                .font(.largeTitle)
                .fontWeight(.bold)

            Text(LocalizedStrings.DeleteAccount.deleteWarning)
                .padding()

            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            }

            Button(action: {
                showConfirmation = true
            }) {
                Text(LocalizedStrings.DeleteAccount.deleteButton)
                    .foregroundColor(.white)
                    .padding()
                    .background(Color.red)
                    .cornerRadius(8)
            }
            .alert(isPresented: $showConfirmation) {
                Alert(
                    title: Text(LocalizedStrings.DeleteAccount.confirmTitle),
                    message: Text(LocalizedStrings.DeleteAccount.confirmMessage),
                    primaryButton: .destructive(Text(LocalizedStrings.DeleteAccount.confirmDelete)) {
                        deleteAccount()
                    },
                    secondaryButton: .cancel()
                )
            }
        }
        .padding()
    }

    private func deleteAccount() {
        isLoading = true
        errorMessage = nil

        ApiService.shared.deleteAccount { result in
            DispatchQueue.main.async {
                isLoading = false
                switch result {
                case .success:
                    // Sign out from Google
                    GIDSignIn.sharedInstance.signOut()
                    // Clear stored tokens
                    TokenStorage.shared.clearTokens()
                    onLogout()
                    self.presentationMode.wrappedValue.dismiss()
                case .failure(let error):
                    errorMessage = error.localizedDescription
                }
            }
        }
    }
}

struct DeleteAccountScreen_Previews: PreviewProvider {
    static var previews: some View {
        DeleteAccountScreen(onLogout: {})
    }
}
