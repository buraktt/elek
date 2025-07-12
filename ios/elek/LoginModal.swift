import SwiftUI

struct LoginModal: View {
    @Binding var isPresented: Bool
    @State private var password = ""

    var body: some View {
        VStack {
            Text("Enter Your Password")
                .font(.headline)
                .padding()

            SecureField("Password", text: $password)
                .textFieldStyle(RoundedBorderTextFieldStyle())
                .padding(.horizontal)

            Button(action: {
                // Handle password submission here
                isPresented = false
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
}
