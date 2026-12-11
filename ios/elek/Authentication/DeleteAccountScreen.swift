import SwiftUI

struct DeleteAccountScreen: View {
    @SwiftUI.Environment(\.presentationMode) var presentationMode
    @EnvironmentObject var userStore: UserStore
    @State private var showConfirmation = false
    @State private var isLoading = false
    @State private var errorMessage: String?
    var onLogout: () -> Void

    var body: some View {
        ScrollView {
            VStack(spacing: ElekSpacing.lg) {
                ElekScreenHeader(title: LocalizedStrings.Account.deleteAccount, accent: ElekColor.pink)

                PastelCard(tone: ElekColor.pinkMist, padding: ElekSpacing.xl) {
                    VStack(spacing: ElekSpacing.md) {
                        PastelIconBadge(systemImage: "exclamationmark.triangle.fill", tone: ElekColor.pink)
                        Text(LocalizedStrings.DeleteAccount.deleteAccountScreenTitle)
                            .font(.elekHeadline)
                            .foregroundColor(ElekColor.ink)
                            .multilineTextAlignment(.center)
                        Text(LocalizedStrings.DeleteAccount.deleteWarning)
                            .font(.elekBody)
                            .foregroundColor(ElekColor.inkSoft)
                            .multilineTextAlignment(.center)
                    }
                    .frame(maxWidth: .infinity)
                }

                if let errorMessage = errorMessage {
                    Text(errorMessage)
                        .font(.elekBodySmall)
                        .foregroundColor(ElekColor.error)
                        .multilineTextAlignment(.center)
                        .frame(maxWidth: .infinity)
                }

                if isLoading {
                    ProgressView()
                        .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
                        .scaleEffect(1.5)
                } else {
                    RaisedButton(title: LocalizedStrings.DeleteAccount.deleteButton, backgroundColor: ElekColor.error) {
                        showConfirmation = true
                    }
                }
            }
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.vertical, ElekSpacing.lg)
            .alert(isPresented: $showConfirmation) {
                Alert(
                    title: Text(LocalizedStrings.DeleteAccount.confirmTitle),
                    message: Text(LocalizedStrings.DeleteAccount.confirmMessage),
                    primaryButton: .destructive(Text(LocalizedStrings.DeleteAccount.confirmDelete)) {
                        deleteAccount()
                    },
                    secondaryButton: .cancel(Text(LocalizedStrings.Common.cancel))
                )
            }
        }
        .elekCanvas()
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func deleteAccount() {
        isLoading = true
        errorMessage = nil

        ApiService.shared.deleteAccount { result in
            DispatchQueue.main.async {
                isLoading = false
                switch result {
                case .success:
                    userStore.logout {
                        onLogout()
                        self.presentationMode.wrappedValue.dismiss()
                    }
                case let .failure(error):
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
