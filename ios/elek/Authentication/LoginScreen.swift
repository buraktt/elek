import SwiftUI
import GoogleSignInSwift
import GoogleSignIn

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
            Image(systemName: "bolt.fill")
                .font(.system(size: 80))
                .foregroundColor(.blue)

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

            GoogleSignInButton(style: .wide, scheme: .dark, action: {
                handleSignInButton()
            })
            .padding(.horizontal)
        }
        .padding()
    }

    func handleSignInButton() {
        guard let rootViewController = UIApplication.shared.windows.first?.rootViewController else {
            print("Could not find root view controller.")
            return
        }

        GIDSignIn.sharedInstance.signIn(withPresenting: rootViewController) { result, error in
            guard error == nil else {
                // Handle error
                self.errorMessage = error?.localizedDescription
                return
            }

            guard let user = result?.user,
                  let idToken = user.idToken?.tokenString else {
                // Handle error
                self.errorMessage = "Could not get user info"
                return
            }

            ApiService.shared.signInWithGoogle(idToken: idToken) { result in
                switch result {
                case .success:
                    onLoginSuccess()
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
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
