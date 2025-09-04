import Foundation
import GoogleSignIn

class UserStore: ObservableObject {
    static let shared = UserStore()

    @Published var user: User?
    @Published var registrationCompleted = false
    
    func fetchUser() {
        ApiService.shared.fetchUser { [weak self] result in
            DispatchQueue.main.async {
                switch result {
                case .success(let user):
                    self?.user = user
                case .failure(let error):
                    print("Error fetching user: \(error)")
                }
            }
        }
    }
    
    func logout() {
        // Clear stored tokens
        TokenStorage.shared.clearTokens()
        
        // Sign out from Google
        GIDSignIn.sharedInstance.signOut()
        
        // Clear user data
        user = nil
        registrationCompleted = false
    }
}
