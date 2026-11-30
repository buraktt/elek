import SwiftUI

struct HomeScreen: View {
    @Binding var isLoggedIn: Bool
    @EnvironmentObject var userStore: UserStore
    @EnvironmentObject var navigationState: NavigationState
    @EnvironmentObject var categoryStore: CategoryStore
    @State private var showVoteScreen = false
    @State private var submittedQuestionId: String? = nil
    @State private var isQuestionScreenActive = false

    var body: some View {
        ZStack(alignment: .bottomTrailing) {
            TabView(selection: $navigationState.selectedTab) {
                FeedScreen()
                    .tabItem {
                        Label(LocalizedStrings.Home.homeTab, systemImage: "list.bullet.rectangle")
                    }
                    .tag(HomeTab.feed)
                QuestionScreen(questionId: navigationState.votedQuestionId, embeddedInTab: true)
                    .tabItem {
                        Label(LocalizedStrings.Home.questionTab, systemImage: "questionmark.circle")
                    }
                    .tag(HomeTab.question)
                    .environmentObject(categoryStore)
                ChatScreen()
                    .environmentObject(navigationState)
                    .tabItem {
                        Label(LocalizedStrings.Home.chatTab, systemImage: "bubble.middle.bottom")
                    }
                    .tag(HomeTab.chat)
                PeopleView()
                    .tabItem {
                        Label(LocalizedStrings.Common.people, systemImage: "person.3")
                    }
                    .tag(HomeTab.people)
                AccountScreen(isLoggedIn: $isLoggedIn)
                    .environmentObject(navigationState)
                    .tabItem {
                        Label(LocalizedStrings.Common.account, systemImage: "person.crop.circle")
                    }
                    .tag(HomeTab.account)
            }
            .tint(ElekColor.pinkDeep)
            .onChange(of: navigationState.navigateToChat) { _, newValue in
                if newValue {
                    navigationState.selectedTab = .chat
                    navigationState.navigateToChat = false

                    // Navigate to chat detail if we have a chatId
                    if let chatId = navigationState.chatIdToNavigate {
                        navigationState.navigationPath.append(chatId)
                        navigationState.chatIdToNavigate = nil
                    }
                }
            }

            // The brand-gradient vote action, floating above the tab bar on every tab.
            Button(action: {
                showVoteScreen = true
            }) {
                HStack(spacing: ElekSpacing.sm) {
                    Image(systemName: "checkmark.rectangle.stack")
                        .font(.system(size: 18, weight: .semibold))
                    Text(LocalizedStrings.Common.vote)
                        .font(.elekButton)
                }
                .foregroundColor(ElekColor.ink)
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.vertical, ElekSpacing.md)
                .background(Capsule().fill(ElekGradient.brand))
                .shadow(color: ElekColor.lilac.opacity(0.5), radius: 10, x: 0, y: 6)
            }
            .padding(.trailing, ElekSpacing.lg)
            .padding(.bottom, 72)
        }
        .elekCanvas()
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
