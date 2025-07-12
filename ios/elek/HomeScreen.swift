import SwiftUI

struct HomeScreen: View {
    @Binding var isLoggedIn: Bool
    @StateObject private var userStore = UserStore()

    var body: some View {
        NavigationView {
            VStack {
                if let user = userStore.user {
                    Text("Welcome, \(user.email)")
                } else {
                    Text("you're logged in")
                }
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
            .onAppear {
                userStore.fetchUser()
            }
        }
    }
}

struct HomeScreen_Previews: PreviewProvider {
    static var previews: some View {
        HomeScreen(isLoggedIn: .constant(true))
    }
}
