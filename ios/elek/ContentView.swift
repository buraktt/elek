import SwiftUI

struct ContentView: View {
    @State private var isLoggedIn = false
    @StateObject private var userStore = UserStore()

    var body: some View {
        VStack {
            if isLoggedIn {
                HomeScreen(isLoggedIn: $isLoggedIn)
                    .environmentObject(userStore)
            } else {
                LandingScreen(isLoggedIn: $isLoggedIn)
            }
        }
        .onAppear(perform: checkLogin)
    }

    private func checkLogin() {
        if TokenStorage.shared.getRefreshToken() != nil {
            isLoggedIn = true
        } else {
            isLoggedIn = false
        }
    }
}

struct ContentView_Previews: PreviewProvider {
    static var previews: some View {
        ContentView()
    }
}
