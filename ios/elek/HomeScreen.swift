import SwiftUI

struct HomeScreen: View {
    @Binding var isLoggedIn: Bool

    var body: some View {
        NavigationView {
            VStack {
                Text("you're logged in")
                Spacer()
            }
            .navigationTitle("Home")
            .navigationBarItems(trailing:
                Button(action: {
                    TokenStorage.shared.clearTokens()
                    isLoggedIn = false
                }) {
                    Text("Logout")
                }
            )
        }
    }
}

struct HomeScreen_Previews: PreviewProvider {
    static var previews: some View {
        HomeScreen(isLoggedIn: .constant(true))
    }
}
