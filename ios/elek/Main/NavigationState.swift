import SwiftUI

class NavigationState: ObservableObject {
    @Published var selectedTab: Int = 0
    @Published var votedQuestionId: String? = nil
    @Published var popToRoot = false
    @Published var navigateToChat = false
    @Published var chatIdToNavigate: String? = nil
    @Published var navigationPath = NavigationPath()
}
