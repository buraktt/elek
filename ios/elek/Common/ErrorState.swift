import Foundation
import Combine

class ErrorState: ObservableObject {
    @Published var badgeErrorData: BadgeErrorData?

    static let shared = ErrorState()

    private init() {}

    func handleBadgeError(data: BadgeErrorData?) {
        DispatchQueue.main.async {
            self.badgeErrorData = data
        }
    }
}
