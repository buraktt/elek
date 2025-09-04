import SwiftUI

struct ContentView: View {
    @StateObject private var userStore = UserStore.shared
    @StateObject private var navigationState = NavigationState()
    @StateObject private var notificationManager = NotificationManager.shared
    @State private var showRegistrationDetail = false
    @State private var isLoggedIn = false
    @State private var isShowingSplash = true
    @State private var showApiDownScreen = false

    var body: some View {
        NavigationStack {
            VStack {
                if isShowingSplash {
                    SplashScreen()
                } else if showApiDownScreen {
                    ApiDownScreen(retryAction: fetchUser)
                } else if isLoggedIn {
                    if showRegistrationDetail {
                        RegistrationDetailScreen()
                            .environmentObject(userStore)
                    } else if let user = userStore.user {
                        if user.registrationCompleted && !user.setupCompleted {
                            CategorySelectionScreen()
                                .environmentObject(userStore)
                        } else if user.registrationCompleted && user.setupCompleted {
                            HomeScreen(isLoggedIn: $isLoggedIn)
                                .environmentObject(userStore)
                                .environmentObject(navigationState)
                        } else {
                            ProgressView()
                        }
                    } else {
                        ProgressView()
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
            .onChange(of: navigationState.popToRoot) { _, newValue in
                if newValue {
                    isLoggedIn = false
                    navigationState.popToRoot = false
                }
            }
        }
    }

    private func fetchUser() {
        showApiDownScreen = false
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
                // Request notification permission and register device after successful login
                NotificationManager.shared.requestPermissionAndRegister()
                NotificationManager.shared.checkFirebaseConfiguration()
                NotificationManager.shared.debugTokenRetrieval()
                // Also try to register device in case token was already received
                NotificationManager.shared.registerDevice()
            case .failure(let error):
                if let nsError = error as NSError?, nsError.domain == "ApiService", nsError.code == 401 {
                    userStore.user = nil
                    isLoggedIn = false
                } else {
                    showApiDownScreen = true
                }
            }
        }
    }
}

struct ContentView_Previews: PreviewProvider {
    static var previews: some View {
        ContentView()
    }
}
