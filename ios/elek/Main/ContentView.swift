import SwiftUI

struct ContentView: View {
    @StateObject private var userStore = UserStore.shared
    @StateObject private var navigationState = NavigationState.shared
    @StateObject private var notificationManager = NotificationManager.shared
    @StateObject private var categoryStore = CategoryStore.shared
    @State private var showRegistrationDetail = false
    @State private var isLoggedIn = false
    @State private var isShowingSplash = true
    @State private var showApiDownScreen = false

    var body: some View {
        NavigationStack(path: $navigationState.navigationPath) {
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
                                .environmentObject(categoryStore)
                        } else if user.registrationCompleted && user.setupCompleted {
                            HomeScreen(isLoggedIn: $isLoggedIn)
                                .environmentObject(userStore)
                                .environmentObject(navigationState)
                                .environmentObject(categoryStore)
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
            .navigationDestination(for: String.self) { chatId in
                ChatDetailScreen(chatId: chatId)
                    .environmentObject(userStore)
                    .environmentObject(navigationState)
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
            .onChange(of: navigationState.chatIdToNavigate) { _, newChatId in
                if let newChatId = newChatId {
                    print("ContentView: Navigating to chat with id \(newChatId)")
                    navigationState.navigationPath.append(newChatId)
                    navigationState.chatIdToNavigate = nil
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

                // If there's a pending notification navigation, trigger it now
                if let chatId = navigationState.chatIdToNavigate {
                    print("ContentView: fetchUser completed, navigating to pending chat with id \(chatId)")
                    navigationState.navigationPath.append(chatId)
                    navigationState.chatIdToNavigate = nil
                }

                // Request notification permission and register device after successful login
                NotificationManager.shared.requestPermissionAndRegister()
                NotificationManager.shared.checkFirebaseConfiguration()
                // NotificationManager.shared.debugTokenRetrieval()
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
            .environmentObject(NavigationState.shared)
    }
}
