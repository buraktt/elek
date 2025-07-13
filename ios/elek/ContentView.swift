import SwiftUI

struct ContentView: View {
    @StateObject private var userStore = UserStore()
    @State private var showRegistrationDetail = false

    var body: some View {
        NavigationStack {
            VStack {
                if userStore.user != nil {
                    if showRegistrationDetail {
                        RegistrationDetailScreen()
                            .environmentObject(userStore)
                    } else {
                        HomeScreen(isLoggedIn: .constant(true))
                            .environmentObject(userStore)
                    }
                } else {
                    LoginScreen(showRegistrationDetail: $showRegistrationDetail, onLoginSuccess: {
                        fetchUser()
                    })
                    .environmentObject(userStore)
                }
            }
            .onAppear(perform: fetchUser)
            .onChange(of: userStore.registrationCompleted) { oldValue, newValue in
                if newValue {
                    showRegistrationDetail = false
                }
            }
        }
    }

    private func fetchUser() {
        if TokenStorage.shared.getRefreshToken() != nil {
            ApiService.shared.fetchUser { result in
                switch result {
                case .success(let user):
                    userStore.user = user
                    if !user.registrationCompleted {
                        showRegistrationDetail = true
                    }
                case .failure:
                    userStore.user = nil
                }
            }
        } else {
            userStore.user = nil
        }
    }
}

struct ContentView_Previews: PreviewProvider {
    static var previews: some View {
        ContentView()
    }
}
