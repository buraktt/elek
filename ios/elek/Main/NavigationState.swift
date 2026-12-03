import SwiftUI

/// Tab order of both clients, see `.agents/docs/design.md`. Screens refer to a tab through this
/// enum, never through a raw index.
enum HomeTab: Int, CaseIterable {
    case feed
    case question
    case chat
    case people
    case account
}

class NavigationState: ObservableObject {
    static let shared = NavigationState()

    @Published var selectedTab: HomeTab = .feed
    @Published var votedQuestionId: String? = nil
    @Published var popToRoot = false
    @Published var chatIdToNavigate: String? = nil
    @Published var navigationPath = NavigationPath()
    @Published var currentChatId: String? = nil
    @Published var navigateToChat = false
}
