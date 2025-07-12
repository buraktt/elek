import SwiftUI

struct LandingScreen: View {
    @State private var email: String = ""
    @State private var showLoginModal = false

    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: "bolt.fill")
                .font(.system(size: 80))
                .foregroundColor(.blue)

            Text("Welcome to Elek")
                .font(.largeTitle)
                .fontWeight(.bold)

            TextField("Email", text: $email)
                .textFieldStyle(RoundedBorderTextFieldStyle())
                .padding(.horizontal)
                .autocapitalization(.none)
                .keyboardType(.emailAddress)

            Button(action: {
                showLoginModal.toggle()
            }) {
                Text("Login / Register")
                    .font(.headline)
                    .foregroundColor(.white)
                    .padding()
                    .frame(maxWidth: .infinity)
                    .background(Color.blue)
                    .cornerRadius(10)
                    .padding(.horizontal)
            }
            .sheet(isPresented: $showLoginModal) {
                LoginModal(isPresented: $showLoginModal)
            }
        }
        .padding()
    }
}

struct LandingScreen_Previews: PreviewProvider {
    static var previews: some View {
        LandingScreen()
    }
}
