import SwiftUI

struct HomeScreen: View {
    @Binding var isLoggedIn: Bool
    @EnvironmentObject var userStore: UserStore
    @State private var showAnswerScreen = false
    @State private var submittedQuestionId: String? = nil
    @State private var isQuestionScreenActive = false
    @State private var selectedTab = 0

    var body: some View {
        NavigationView {
            ZStack {
                TabView(selection: $selectedTab) {
                    HomeContentView(isLoggedIn: $isLoggedIn)
                        .tabItem {
                            Label(LocalizedStrings.Home.homeTab, systemImage: "house")
                        }
                        .tag(0)
                    MyQuestionsScreen()
                        .tabItem {
                            Label(LocalizedStrings.Home.myQuestionsTab, systemImage: "questionmark.circle")
                        }
                        .tag(1)
                    Color.clear
                        .tabItem {
                            // Empty label for spacing
                            Label("", systemImage: "")
                        }
                        .tag(2)
                        .disabled(true)
                    ChatScreen()
                        .tabItem {
                            Label(LocalizedStrings.Home.chatTab, systemImage: "bubble.left.and.bubble.right")
                        }
                        .tag(3)
                    AccountScreen(isLoggedIn: $isLoggedIn)
                        .tabItem {
                            Image(systemName: "person.circle")
                            Label(LocalizedStrings.Home.accountTab, systemImage: "person.circle")
                        }
                        .tag(4)
                }
                .onChange(of: selectedTab) { _, newValue in
                    if newValue == 2 {
                        selectedTab = 1 // or 3, whichever you prefer as fallback
                    }
                }

                VStack {
                    Spacer()
                    Button(action: {
                        self.showAnswerScreen = true
                    }) {
                        Image(systemName: "plus")
                            .font(.largeTitle)
                            .foregroundColor(.white)
                            .padding()
                            .background(Color.blue)
                            .clipShape(Circle())
                            .shadow(radius: 10)
                    }
                    .padding(.bottom, 0)
                }
            }
            // .navigationBarItems(trailing:
            //     HStack {
            //         Button(action: {
            //             TokenStorage.shared.clearTokens()
            //             isLoggedIn = false
            //         }) {
            //             Text(LocalizedStrings.Home.logoutButton)
            //         }
            //     }
            // )
            .sheet(isPresented: $showAnswerScreen) {
                AnswerScreen(isPresented: $showAnswerScreen, submittedQuestionId: $submittedQuestionId)
            }
            .onChange(of: showAnswerScreen) { _, newValue in
                if !newValue, submittedQuestionId != nil {
                    isQuestionScreenActive = true
                }
            }
            .navigationDestination(isPresented: $isQuestionScreenActive) {
                QuestionScreen(questionId: submittedQuestionId ?? "")
            }
        }
    }
}

struct HomeContentView: View {
    @Binding var isLoggedIn: Bool
    @EnvironmentObject var userStore: UserStore
    @State private var showRegistrationDetail = false

    var body: some View {
        VStack {
            if let user = userStore.user {
                Text(String(format: LocalizedStrings.Home.welcomeUser, user.name))
            } else {
                Text(LocalizedStrings.Home.loggedIn)
            }
            Spacer()
            NavigationLink(destination: ProfileView(userId: "2zmgpvg9eJzOOrYYK49T4qqIBTo")) {
                Text("Go to Profile")
            }
        }
        .onAppear {
            userStore.fetchUser()
        }
        .onChange(of: userStore.user) { oldValue, newValue in
            if let user = newValue, !user.registrationCompleted {
                showRegistrationDetail = true
            }
        }
        .sheet(isPresented: $showRegistrationDetail) {
            RegistrationDetailScreen()
                .environmentObject(userStore)
                .interactiveDismissDisabled()
        }
    }
}

struct HomeScreen_Previews: PreviewProvider {
    static var previews: some View {
        HomeScreen(isLoggedIn: .constant(true))
    }
}
