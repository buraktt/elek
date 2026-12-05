import SwiftUI

struct ContentView: View {
    @StateObject private var userStore = UserStore.shared
    @StateObject private var navigationState = NavigationState.shared
    @StateObject private var notificationManager = NotificationManager.shared
    @StateObject private var categoryStore = CategoryStore.shared
    // routing is driven by server-provided user.state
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
                    if let user = userStore.user {
                        // Route by server-provided user.state
                        let state = user.state ?? ""
                        if state == "register" {
                            RegistrationDetailScreen()
                                .environmentObject(userStore)
                        } else if state == "categories" {
                            CategorySelectionScreen(isOnboarding: true)
                                .environmentObject(userStore)
                                .environmentObject(categoryStore)
                        } else if state == "communicationPreferences" {
                            CommunicationSettingsScreen()
                                .environmentObject(userStore)
                                .environmentObject(categoryStore)
                                .onAppear {
                                    // pass the onboarding flag when saving from the screen
                                }
                        } else if state == "" {
                            // No state means normal flow -> show home
                            HomeScreen(isLoggedIn: $isLoggedIn)
                                .environmentObject(userStore)
                                .environmentObject(navigationState)
                                .environmentObject(categoryStore)
                        } else {
                            // Unknown state: show a progress view while resolving
                            ProgressView()
                        }
                    } else {
                        ProgressView()
                    }
                } else {
                    LoginScreen(onLoginSuccess: {
                        isLoggedIn = true
                        fetchUser()
                    })
                    .environmentObject(userStore)
                }
            }
            .elekCanvas()
            .tint(ElekColor.pinkDeep)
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
            // routing driven entirely by server-provided user.state; no local registration flag
            .onChange(of: isLoggedIn) { _, newValue in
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
            case let .success(user):
                userStore.user = user
                // Routing is handled by server-provided state (no local boolean guard needed)

                // If there's a pending notification navigation, trigger it now
                if let chatId = navigationState.chatIdToNavigate {
                    print("ContentView: fetchUser completed, navigating to pending chat with id \(chatId)")
                    navigationState.navigationPath.append(chatId)
                    navigationState.chatIdToNavigate = nil
                }

                // Do NOT request notification permission automatically after login/launch.
                // Permission should only be requested when the user explicitly enables notifications
                // (for example from CommunicationSettingsScreen). We still perform harmless checks
                // and try to register the device if a token is already available.
                NotificationManager.shared.checkFirebaseConfiguration()
                // NotificationManager.shared.debugTokenRetrieval()
                NotificationManager.shared.registerDevice()
            case let .failure(error):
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
