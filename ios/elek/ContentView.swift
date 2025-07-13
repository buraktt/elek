import SwiftUI

struct ContentView: View {
    @State private var isLoggedIn = false
    @StateObject private var userStore = UserStore()
    @State private var showRegistrationDetail = false

    var body: some View {
        NavigationStack {
            VStack {
                if isLoggedIn {
                    if showRegistrationDetail {
                        RegistrationDetailScreen()
                            .environmentObject(userStore)
                    } else {
                        HomeScreen(isLoggedIn: $isLoggedIn)
                            .environmentObject(userStore)
                    }
                } else {
                    LandingScreen(isLoggedIn: $isLoggedIn, showRegistrationDetail: $showRegistrationDetail)
                        .environmentObject(userStore)
                }
            }
            .onAppear(perform: checkLogin)
        }
    }

    private func checkLogin() {
        if TokenStorage.shared.getRefreshToken() != nil {
            isLoggedIn = true
            // We need to fetch the user to check if registration is complete
            ApiService.shared.fetchUser { result in
                switch result {
                case .success(let user):
                    userStore.user = user
                    if !user.registrationCompleted {
                        showRegistrationDetail = true
                    }
                case .failure:
                    // Handle error, maybe logout the user
                    isLoggedIn = false
                }
            }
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
