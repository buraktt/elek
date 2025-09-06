import SwiftUI

class NavigationState: ObservableObject {
    static let shared = NavigationState()
    
    @Published var selectedTab: Int = 0
    @Published var votedQuestionId: String? = nil
    @Published var popToRoot = false
    @Published var chatIdToNavigate: String? = nil
    @Published var navigationPath = NavigationPath()
    @Published var currentChatId: String? = nil
    @Published var navigateToChat: Bool = false
}
