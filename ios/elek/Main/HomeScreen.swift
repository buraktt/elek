import SwiftUI

struct HomeScreen: View {
    @Binding var isLoggedIn: Bool
    @EnvironmentObject var userStore: UserStore
    @EnvironmentObject var navigationState: NavigationState
    @EnvironmentObject var categoryStore: CategoryStore
    @State private var showVoteScreen = false
    @State private var submittedQuestionId: String? = nil
    @State private var isQuestionScreenActive = false
    @State private var selectedTab = 0

    var body: some View {
        ZStack {
            TabView(selection: $navigationState.selectedTab) {
                FeedScreen()
                    .tabItem {
                        Label(LocalizedStrings.Home.homeTab, systemImage: "list.bullet.rectangle")
                    }
                    .tag(0)
                QuestionScreen(questionId: navigationState.votedQuestionId, embeddedInTab: true)
                    .tabItem {
                        Label(LocalizedStrings.Home.questionTab, systemImage: "questionmark.circle")
                    }
                    .tag(1)
                    .environmentObject(categoryStore)
                // Removed hidden/blank tab (was tag 2)
                ChatScreen()
                    .environmentObject(navigationState)
                    .tabItem {
                        Label(LocalizedStrings.Home.chatTab, systemImage: "bubble.middle.bottom")
                    }
                    .tag(3)
                AccountScreen(isLoggedIn: $isLoggedIn)
                    .environmentObject(navigationState)
                    .tabItem {
                        Label(LocalizedStrings.Common.account, systemImage: "person.crop.circle")
                    }
                    .tag(4)
                PeopleView()
                    .tabItem {
                        Label(LocalizedStrings.Common.people, systemImage: "person.3")
                    }
                    .tag(5)
            }
            // .onChange(of: navigationState.selectedTab) { _, newValue in
            //     if newValue == 2 {
            //         navigationState.selectedTab = 1 // or 3, whichever you prefer as fallback
            //     }
            // }
            .onChange(of: navigationState.navigateToChat) { _, newValue in
                if newValue {
                    print("HomeScreen: Switching to chat tab, current tab: \(navigationState.selectedTab)")
                    navigationState.selectedTab = 3 // Switch to chat tab
                    navigationState.navigateToChat = false // Reset the flag
                    print("HomeScreen: Switched to chat tab, new tab: \(navigationState.selectedTab)")
                    
                    // Navigate to chat detail if we have a chatId
                    if let chatId = navigationState.chatIdToNavigate {
                        print("HomeScreen: Navigating to chat detail: \(chatId)")
                        navigationState.navigationPath.append(chatId)
                        navigationState.chatIdToNavigate = nil
                    }
                }
            }

            // Floating vote button positioned at bottom-right above the tab bar
            VStack {
                Spacer()
                HStack {
                    Spacer()
                    Button(action: {
                        self.showVoteScreen = true
                    }) {
                        Image(systemName: "checkmark.rectangle.stack")
                            .font(.system(size: 24))
                            .foregroundColor(.white)
                            .padding(16)
                            .background(Color.blue)
                            .clipShape(Circle())
                            .shadow(radius: 6)
                    }
                    .padding(.trailing, 16)
                    .padding(.bottom, 64)
                }
            }
        }
        .sheet(isPresented: $showVoteScreen) {
            VoteScreen(isPresented: $showVoteScreen, navigationState: navigationState)
                .environmentObject(categoryStore)
        }
        .onChange(of: showVoteScreen) { _, newValue in
            if !newValue, submittedQuestionId != nil {
                isQuestionScreenActive = true
            }
        }
        .navigationDestination(isPresented: $isQuestionScreenActive) {
            QuestionScreen(questionId: submittedQuestionId ?? "", embeddedInTab: false)
        }
    }
}


struct HomeScreen_Previews: PreviewProvider {
    static var previews: some View {
        HomeScreen(isLoggedIn: .constant(true))
    }
}
