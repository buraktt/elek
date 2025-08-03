import SwiftUI

struct ContentView: View {
    @StateObject private var userStore = UserStore.shared
    @State private var showRegistrationDetail = false
    @State private var isLoggedIn = false
    @State private var isShowingSplash = true

    var body: some View {
        NavigationStack {
            VStack {
                if isShowingSplash {
                    SplashScreen()
                } else if isLoggedIn {
                    if showRegistrationDetail {
                        RegistrationDetailScreen()
                            .environmentObject(userStore)
                    } else {
                        HomeScreen(isLoggedIn: $isLoggedIn)
                            .environmentObject(userStore)
                    }
                } else {
                    LoginScreen(showRegistrationDetail: $showRegistrationDetail, onLoginSuccess: {
                        isLoggedIn = true
                        fetchUser()
                    })
                    .environmentObject(userStore)
                }
            }
            .onAppear {
                isLoggedIn = TokenStorage.shared.getRefreshToken() != nil
                if isLoggedIn {
                    fetchUser()
                } else {
                    isShowingSplash = false
                }
            }
            .onChange(of: userStore.registrationCompleted) { oldValue, newValue in
                if newValue {
                    showRegistrationDetail = false
                }
            }
            .onChange(of: isLoggedIn) { oldValue, newValue in
                if !newValue {
                    TokenStorage.shared.clearTokens()
                    userStore.user = nil
                }
            }
            .onReceive(NotificationCenter.default.publisher(for: .didFailToRefreshToken)) { _ in
                isLoggedIn = false
                userStore.user = nil
                TokenStorage.shared.clearTokens()
            }
        }
    }

    private func fetchUser() {
        ApiService.shared.fetchUser { result in
            defer {
                isShowingSplash = false
            }
            switch result {
            case .success(let user):
                userStore.user = user
                if !user.registrationCompleted {
                    showRegistrationDetail = true
                }
            case .failure:
                userStore.user = nil
                isLoggedIn = false
            }
        }
    }
}

struct ContentView_Previews: PreviewProvider {
    static var previews: some View {
        ContentView()
    }
}
