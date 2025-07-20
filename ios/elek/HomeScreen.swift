import SwiftUI

struct HomeScreen: View {
    @Binding var isLoggedIn: Bool
    @EnvironmentObject var userStore: UserStore
    @State private var showAnswerScreen = false
    @State private var submittedQuestionId: String? = nil
    @State private var isQuestionScreenActive = false

    var body: some View {
        NavigationView {
            ZStack {
                TabView {
                    HomeContentView(isLoggedIn: $isLoggedIn)
                        .tabItem {
                            Label("Home", systemImage: "house")
                        }

                    AccountScreen(isLoggedIn: $isLoggedIn)
                        .tabItem {
                            Image(systemName: "person.circle")
                            Label("Account", systemImage: "person.circle")
                        }
                        .padding(.trailing, 20)

                    ChatScreen()
                        .tabItem {
                            Label("Chat", systemImage: "bubble.left.and.bubble.right")
                        }
                        .padding(.leading, 20)

                    MyQuestionsScreen()
                        .tabItem {
                            Label("My Questions", systemImage: "questionmark.circle")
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
                    .padding(.bottom, 20)
                }
            }
            .navigationBarItems(trailing:
                HStack {
                    Button(action: {
                        TokenStorage.shared.clearTokens()
                        isLoggedIn = false
                    }) {
                        Text("Logout")
                    }
                }
            )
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
                Text("Welcome, \(user.name)")
            } else {
                Text("you're logged in")
            }
            Spacer()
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
