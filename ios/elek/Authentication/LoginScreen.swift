import SwiftUI
import GoogleSignIn
import AuthenticationServices

protocol NetworkSession {
    func dataTask(with request: URLRequest, completionHandler: @escaping @Sendable (Data?, URLResponse?, Error?) -> Void) -> URLSessionDataTask
}

extension URLSession: NetworkSession {}

struct LoginScreen: View {
    @State private var email: String = ""
    @State private var showPasswordModal = false
    @State private var errorMessage: String?
    var onLoginSuccess: () -> Void
    @Binding var showRegistrationDetail: Bool
    @EnvironmentObject var userStore: UserStore

    let networkSession: NetworkSession

    init(showRegistrationDetail: Binding<Bool>, onLoginSuccess: @escaping () -> Void, networkSession: NetworkSession = URLSession.shared) {
        self._showRegistrationDetail = showRegistrationDetail
        self.onLoginSuccess = onLoginSuccess
        self.networkSession = networkSession
    }

    var body: some View {
        VStack(spacing: 20) {
            Image("elek")
                .resizable()
                .scaledToFit()
                .frame(width: 160, height: 160)

            Text(LocalizedStrings.Login.welcome)
                .font(.largeTitle)
                .fontWeight(.bold)

            TextField(LocalizedStrings.Login.emailPlaceholder, text: $email)
                .textFieldStyle(RoundedBorderTextFieldStyle())
                .padding(.horizontal)
                .autocapitalization(.none)
                .keyboardType(.emailAddress)

            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
                    .padding(.horizontal)
            }

            Button(action: {
                validateAndRegister()
            }) {
                Text(LocalizedStrings.Login.loginRegisterButton)
                    .font(.headline)
                    .foregroundColor(.white)
                    .padding()
                    .frame(maxWidth: .infinity)
                    .background(Color.blue)
                    .cornerRadius(10)
                    .padding(.horizontal)
            }
            .sheet(isPresented: $showPasswordModal) {
                PasswordModal(isPresented: $showPasswordModal, showRegistrationDetail: $showRegistrationDetail, onLoginSuccess: onLoginSuccess, email: email)
                    .environmentObject(userStore)
            }

            Button(action: {
                signInWithGoogle()
            }) {
                HStack {
                    Image(systemName: "g.circle.fill")
                        .foregroundColor(.red)
                    Text("Sign in with Google")
                        .font(.headline)
                        .foregroundColor(.black)
                }
                .padding()
                .frame(maxWidth: .infinity)
                .background(Color.white)
                .cornerRadius(10)
                .overlay(
                    RoundedRectangle(cornerRadius: 10)
                        .stroke(Color.gray, lineWidth: 1)
                )
                .padding(.horizontal)
            }

            SignInWithAppleButton(.signIn) { request in
                request.requestedScopes = [.fullName, .email]
            } onCompletion: { result in
                switch result {
                case .success(let authResults):
                    handleAppleSignIn(authResults)
                case .failure(let error):
                    DispatchQueue.main.async {
                        self.errorMessage = error.localizedDescription
                    }
                }
            }
            .signInWithAppleButtonStyle(.black)
            .frame(height: 50)
            .padding(.horizontal)
        }
        .padding()
    }

    func validateAndRegister() {
        if email.isEmpty {
            errorMessage = LocalizedStrings.Login.emptyEmailError
            return
        }

        guard let url = URL(string: Config.apiUrl + "/user/register") else { return }

        let body: [String: String] = ["email": email]

        guard let finalBody = try? JSONEncoder().encode(body) else {return}

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.httpBody = finalBody
        request.addValue("application/json", forHTTPHeaderField: "Content-Type")

        networkSession.dataTask(with: request) { data, response, error in
            if let error = error {
                DispatchQueue.main.async {
                    self.errorMessage = error.localizedDescription
                }
                return
            }

            guard let httpResponse = response as? HTTPURLResponse else {
                DispatchQueue.main.async {
                    self.errorMessage = LocalizedStrings.Login.invalidResponseError
                }
                return
            }

            if httpResponse.statusCode == 200 {
                DispatchQueue.main.async {
                    self.showPasswordModal = true
                    self.errorMessage = nil
                }
            } else {
                if let data = data, let errorString = String(data: data, encoding: .utf8) {
                    DispatchQueue.main.async {
                        self.errorMessage = errorString
                    }
                } else {
                    DispatchQueue.main.async {
                        self.errorMessage = LocalizedStrings.Login.unknownError
                    }
                }
            }
        }.resume()
    }

    func signInWithGoogle() {
        guard let windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
              let window = windowScene.windows.first,
              let presentingViewController = window.rootViewController else {
            self.errorMessage = "Unable to present Google Sign-In"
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
                case .success(let loginResponse):
                    TokenStorage.shared.storeTokens(accessToken: loginResponse.accessToken, refreshToken: loginResponse.refreshToken)
                    self.onLoginSuccess()
                case .failure(let error):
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
                  let authorizationCodeString = String(data: authorizationCode, encoding: .utf8) else {
                DispatchQueue.main.async {
                    self.errorMessage = "Failed to get identity token or authorization code"
                }
                return
            }
            // Send the identity token and authorization code to the backend
            self.loginWithApple(idToken: identityTokenString, authorizationCode: authorizationCodeString)
        default:
            DispatchQueue.main.async {
                self.errorMessage = "Unexpected authorization result"
            }
        }
    }

    func loginWithApple(idToken: String, authorizationCode: String) {
        ApiService.shared.loginWithApple(idToken: idToken, authorizationCode: authorizationCode) { result in
            DispatchQueue.main.async {
                switch result {
                case .success(let loginResponse):
                    TokenStorage.shared.storeTokens(accessToken: loginResponse.accessToken, refreshToken: loginResponse.refreshToken)
                    self.onLoginSuccess()
                case .failure(let error):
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
        LoginScreen(showRegistrationDetail: .constant(false), onLoginSuccess: {})
            .environmentObject(UserStore.shared)
    }
}
