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
                DispatchQueue.main.asyncAfter(deadline: .now() + 2.0) {
                    self.isShowingSplash = false
                    self.isLoggedIn = TokenStorage.shared.getRefreshToken() != nil
                    if self.isLoggedIn {
                        self.fetchUser()
                    }
                }
            }
            .onChange(of: userStore.registrationCompleted) { oldValue, newValue in
                if newValue {
                    showRegistrationDetail = false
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
