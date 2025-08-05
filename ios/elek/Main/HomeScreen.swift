import SwiftUI

struct HomeScreen: View {
    @Binding var isLoggedIn: Bool
    @EnvironmentObject var userStore: UserStore
    @StateObject private var navigationState = NavigationState()
    @State private var showVoteScreen = false
    @State private var submittedQuestionId: String? = nil
    @State private var isQuestionScreenActive = false
    @State private var selectedTab = 0

    var body: some View {
        NavigationView {
            ZStack {
                TabView(selection: $navigationState.selectedTab) {
                    FeedScreen()
                        .tabItem {
                            Label(LocalizedStrings.Home.homeTab, systemImage: "list.bullet.rectangle")
                        }
                        .tag(0)
                    QuestionScreen(questionId: navigationState.votedQuestionId)
                        .tabItem {
                            Label(LocalizedStrings.Home.questionTab, systemImage: "questionmark.circle")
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
                            Label(LocalizedStrings.Home.chatTab, systemImage: "bubble.middle.bottom")
                        }
                        .tag(3)
                    AccountScreen(isLoggedIn: $isLoggedIn)
                        .tabItem {
                            Label(LocalizedStrings.Home.accountTab, systemImage: "person.crop.circle")
                        }
                        .tag(4)
                }
                .onChange(of: navigationState.selectedTab) { _, newValue in
                    if newValue == 2 {
                        navigationState.selectedTab = 1 // or 3, whichever you prefer as fallback
                    }
                }

                VStack {
                    Spacer()
                    Button(action: {
                        self.showVoteScreen = true
                    }) {
                        Image(systemName: "checkmark.rectangle.stack")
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
            .sheet(isPresented: $showVoteScreen) {
                VoteScreen(isPresented: $showVoteScreen, navigationState: navigationState)
            }
            .onChange(of: showVoteScreen) { _, newValue in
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


struct HomeScreen_Previews: PreviewProvider {
    static var previews: some View {
        HomeScreen(isLoggedIn: .constant(true))
    }
}
