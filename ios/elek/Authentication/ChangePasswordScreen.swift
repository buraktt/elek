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
        .navigationTitle(LocalizedStrings.Account.changePassword)
    }
}

struct ChangePasswordScreen_Previews: PreviewProvider {
    static var previews: some View {
        ChangePasswordScreen()
    }
}
