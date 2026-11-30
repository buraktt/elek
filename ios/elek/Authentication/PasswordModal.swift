import SwiftUI

struct PasswordModal: View {
    @Binding var isPresented: Bool
    var onLoginSuccess: () -> Void
    @State private var password = ""
    @State private var errorMessage: String?
    @EnvironmentObject var userStore: UserStore
    var email: String

    var body: some View {
        VStack(spacing: ElekSpacing.lg) {
            PastelIconBadge(systemImage: "lock.fill", tone: ElekColor.pink)

            Text("Enter Your Password")
                .font(.elekDisplay)
                .foregroundColor(ElekColor.ink)
                .multilineTextAlignment(.center)

            Text(email).hidden()

            SecureField("Password", text: $password)
                .font(.elekBody)
                .foregroundColor(ElekColor.ink)
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.vertical, ElekSpacing.md)
                .background(
                    RoundedRectangle(cornerRadius: ElekRadius.button)
                        .fill(ElekColor.surfaceMuted)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: ElekRadius.button)
                        .stroke(ElekColor.hairline, lineWidth: 1)
                )

            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .font(.elekBodySmall)
                    .foregroundColor(ElekColor.error)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }

            RaisedButton(title: LocalizedStrings.Common.submit, backgroundColor: ElekColor.pink) {
                login()
            }
        }
        .padding(ElekSpacing.xl)
        .frame(maxWidth: .infinity)
        .background(
            RoundedRectangle(cornerRadius: ElekRadius.sheet)
                .fill(ElekColor.surface)
        )
        .padding(ElekSpacing.lg)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .elekCanvas()
    }

    func login() {
        guard let url = URL(string: Config.apiUrl + "/user/loginWithEmail") else { return }

        let body: [String: String] = ["email": email, "password": password]

        guard let finalBody = try? JSONEncoder().encode(body) else { return }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.httpBody = finalBody
        request.addValue("application/json", forHTTPHeaderField: "Content-Type")

        URLSession.shared.dataTask(with: request) { data, response, error in
            if let error = error {
                DispatchQueue.main.async {
                    self.errorMessage = error.localizedDescription
                }
                return
            }

            guard let httpResponse = response as? HTTPURLResponse else {
                DispatchQueue.main.async {
                    self.errorMessage = "Invalid response from server."
                }
                return
            }

            if httpResponse.statusCode == 200 {
                if let data = data {
                    if let dataString = String(data: data, encoding: .utf8) {
                        print("Received data: \(dataString)")
                    }

                    let decoder = JSONDecoder()
                    if let tokens = try? decoder.decode(Tokens.self, from: data) {
                        TokenStorage.shared.storeTokens(accessToken: tokens.accessToken, refreshToken: tokens.refreshToken)

                        onLoginSuccess()
                        isPresented = false
                    } else {
                        DispatchQueue.main.async {
                            self.errorMessage = "Failed to decode tokens."
                        }
                    }
                }
            } else if let data = data, let errorString = String(data: data, encoding: .utf8) {
                DispatchQueue.main.async {
                    self.errorMessage = errorString
                }
            } else {
                DispatchQueue.main.async {
                    self.errorMessage = "An unknown error occurred."
                }
            }
        }.resume()
    }
}

struct Tokens: Decodable {
    let accessToken: String
    let refreshToken: String
}
