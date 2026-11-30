import SwiftUI

struct ChangePasswordScreen: View {
    var body: some View {
        VStack(spacing: ElekSpacing.md) {
            ElekScreenHeader(title: LocalizedStrings.Account.changePassword, accent: ElekColor.pink)

            PastelCard(tone: ElekColor.surface) {
                HStack(spacing: ElekSpacing.md) {
                    PastelIconBadge(systemImage: "lock.fill", tone: ElekColor.lilac)
                    Text(LocalizedStrings.ChangePassword.changePasswordScreenTitle)
                        .font(.elekBody)
                        .foregroundColor(ElekColor.inkSoft)
                        .multilineTextAlignment(.leading)
                    Spacer(minLength: ElekSpacing.sm)
                }
            }
            .padding(.horizontal, ElekSpacing.lg)

            Spacer(minLength: 0)
        }
        .elekCanvas()
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct ChangePasswordScreen_Previews: PreviewProvider {
    static var previews: some View {
        ChangePasswordScreen()
    }
}
