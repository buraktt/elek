import AuthenticationServices
import GoogleSignIn
import SwiftUI

struct LoginScreen: View {
    @State private var errorMessage: String?
    var onLoginSuccess: () -> Void
    @EnvironmentObject var userStore: UserStore

    init(onLoginSuccess: @escaping () -> Void) {
        self.onLoginSuccess = onLoginSuccess
    }

    var body: some View {
        ScrollView {
            VStack(spacing: ElekSpacing.xl) {
                loginMark

                Text(LocalizedStrings.Login.welcome)
                    .font(.elekDisplay)
                    .tracking(-1)
                    .foregroundColor(ElekColor.ink)

                Capsule()
                    .fill(ElekColor.pink)
                    .frame(width: 28, height: 3)

                // Apple first, then Google; both sit directly on the canvas, full width.
                VStack(spacing: ElekSpacing.md) {
                    SignInWithAppleButton(.signIn) { request in
                        request.requestedScopes = [.fullName, .email]
                    } onCompletion: { result in
                        switch result {
                        case let .success(authResults):
                            handleAppleSignIn(authResults)
                        case let .failure(error):
                            DispatchQueue.main.async {
                                self.errorMessage = error.localizedDescription
                            }
                        }
                    }
                    .signInWithAppleButtonStyle(.whiteOutline)
                    .frame(height: 48)

                    googleButton

                    if let errorMessage = errorMessage {
                        Text(errorMessage)
                            .font(.elekBodySmall)
                            .foregroundColor(ElekColor.error)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.vertical, ElekSpacing.xxl)
        }
        .elekCanvas()
    }

    /// The app mark, flat on the canvas: no ring, no decoration under the oversized wordmark.
    private var loginMark: some View {
        Image("elek")
            .resizable()
            .scaledToFit()
            .frame(width: 104, height: 104)
    }

    /// Surface fill with a hairline border, the same height as the Apple button.
    private var googleButton: some View {
        Button(action: {
            signInWithGoogle()
        }) {
            HStack(spacing: ElekSpacing.sm) {
                Image(systemName: "g.circle.fill")
                    .foregroundColor(ElekColor.pinkDeep)
                Text("Sign in with Google")
                    .font(.elekButton)
                    .foregroundColor(ElekColor.ink)
            }
            .frame(maxWidth: .infinity, minHeight: 48, maxHeight: 48)
            .background(
                RoundedRectangle(cornerRadius: ElekRadius.button)
                    .fill(ElekColor.surface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: ElekRadius.button)
                    .stroke(ElekColor.hairline, lineWidth: 1)
            )
        }
        .buttonStyle(PlainButtonStyle())
    }

    func signInWithGoogle() {
        guard let windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
              let window = windowScene.windows.first,
              let presentingViewController = window.rootViewController
        else {
            errorMessage = "Unable to present Google Sign-In"
            return
        }

        GIDSignIn.sharedInstance.signIn(withPresenting: presentingViewController) { signInResult, error in
            if let error = error {
                DispatchQueue.main.async {
                    self.errorMessage = error.localizedDescription
                }
                return
            }

            guard let signInResult = signInResult, let idToken = signInResult.user.idToken?.tokenString else {
                DispatchQueue.main.async {
                    self.errorMessage = "Failed to get ID token"
                }
                return
            }

            // Send the ID token to the backend
            self.loginWithGoogle(idToken: idToken)
        }
    }

    func loginWithGoogle(idToken: String) {
        ApiService.shared.loginWithGoogle(idToken: idToken) { result in
            DispatchQueue.main.async {
                switch result {
                case let .success(loginResponse):
                    TokenStorage.shared.storeTokens(accessToken: loginResponse.accessToken, refreshToken: loginResponse.refreshToken)
                    self.onLoginSuccess()
                case let .failure(error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    func handleAppleSignIn(_ authResults: ASAuthorization) {
        switch authResults.credential {
        case let appleIDCredential as ASAuthorizationAppleIDCredential:
            guard let identityToken = appleIDCredential.identityToken,
                  let identityTokenString = String(data: identityToken, encoding: .utf8),
                  let authorizationCode = appleIDCredential.authorizationCode,
                  let authorizationCodeString = String(data: authorizationCode, encoding: .utf8)
            else {
                DispatchQueue.main.async {
                    self.errorMessage = "Failed to get identity token or authorization code"
                }
                return
            }
            // Apple only returns the name on the first authorization, and not in the ID token
            let fullName = appleIDCredential.fullName.map {
                PersonNameComponentsFormatter().string(from: $0).trimmingCharacters(in: .whitespacesAndNewlines)
            }
            // Send the identity token, authorization code and name to the backend
            loginWithApple(idToken: identityTokenString, authorizationCode: authorizationCodeString, fullName: fullName)
        default:
            DispatchQueue.main.async {
                self.errorMessage = "Unexpected authorization result"
            }
        }
    }

    func loginWithApple(idToken: String, authorizationCode: String, fullName: String?) {
        ApiService.shared.loginWithApple(idToken: idToken, authorizationCode: authorizationCode, fullName: fullName) { result in
            DispatchQueue.main.async {
                switch result {
                case let .success(loginResponse):
                    TokenStorage.shared.storeTokens(accessToken: loginResponse.accessToken, refreshToken: loginResponse.refreshToken)
                    self.onLoginSuccess()
                case let .failure(error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }
}

struct LoginScreen_Previews: PreviewProvider {
    static var previews: some View {
        Landing_Previews.previews
    }
}

struct Landing_Previews: PreviewProvider {
    static var previews: some View {
        LoginScreen(onLoginSuccess: {})
            .environmentObject(UserStore.shared)
    }
}
