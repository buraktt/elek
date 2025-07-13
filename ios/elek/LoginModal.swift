import SwiftUI

struct LoginModal: View {
    @Binding var isPresented: Bool
    @Binding var isLoggedIn: Bool
    @Binding var showRegistrationDetail: Bool
    @State private var password = ""
    @State private var errorMessage: String?
    @EnvironmentObject var userStore: UserStore
    var email: String

    var body: some View {
        VStack {
            Text("Enter Your Password")
                .font(.headline)
                .padding()

            Text(email).hidden()
            SecureField("Password", text: $password)
                .textFieldStyle(RoundedBorderTextFieldStyle())
                .padding(.horizontal)

            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
                    .padding(.horizontal)
            }

            Button(action: {
                login()
            }) {
                Text("Submit")
                    .font(.headline)
                    .foregroundColor(.white)
                    .padding()
                    .frame(maxWidth: .infinity)
                    .background(Color.blue)
                    .cornerRadius(10)
                    .padding()
            }
        }
    }

    func login() {
        guard let url = URL(string: "http://localhost:8080/user/loginWithEmail") else { return }

        let body: [String: String] = ["email": email, "password": password]

        guard let finalBody = try? JSONEncoder().encode(body) else {return}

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
                    let decoder = JSONDecoder()
                    if let tokens = try? decoder.decode(Tokens.self, from: data) {
                        TokenStorage.shared.storeTokens(accessToken: tokens.accessToken, refreshToken: tokens.refreshToken)

                        ApiService.shared.fetchUser { result in
                            switch result {
                            case .success(let user):
                                userStore.user = user
                                if user.registrationCompleted {
                                    isLoggedIn = true
                                } else {
                                    showRegistrationDetail = true
                                }
                                isPresented = false
                            case .failure(let error):
                                self.errorMessage = error.localizedDescription
                            }
                        }
                    } else {
                        DispatchQueue.main.async {
                            self.errorMessage = "Failed to decode tokens."
                        }
                    }
                }
            } else {
                if let data = data, let errorString = String(data: data, encoding: .utf8) {
                    DispatchQueue.main.async {
                        self.errorMessage = errorString
                    }
                } else {
                    DispatchQueue.main.async {
                        self.errorMessage = "An unknown error occurred."
                    }
                }
            }
        }.resume()
    }
}

struct Tokens: Decodable {
    let accessToken: String
    let refreshToken: String
}
