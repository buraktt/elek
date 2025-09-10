import Foundation
import GoogleSignIn

class UserStore: ObservableObject {
    static let shared = UserStore()

    @Published var user: User?
    @Published var registrationCompleted = false
    
    func fetchUser() async {
        await withCheckedContinuation { continuation in
            ApiService.shared.fetchUser { [weak self] result in
                DispatchQueue.main.async {
                    switch result {
                    case .success(let user):
                        self?.user = user
                    case .failure(let error):
                        print("Error fetching user: \(error)")
                    }
                    continuation.resume()
                }
            }
        }
    }
    
    func logout(completion: (() -> Void)? = nil) {
        let deviceId = UIDevice.current.identifierForVendor?.uuidString ?? "unknown"
        
        ApiService.shared.unregisterDevice(deviceId: deviceId) { [weak self] result in
            switch result {
            case .success:
                print("Device unregistered successfully")
            case .failure(let error):
                print("Failed to unregister device: \(error)")
            }
            
            // Clear stored tokens
            TokenStorage.shared.clearTokens()
            
            // Sign out from Google
            GIDSignIn.sharedInstance.signOut()
            
            // Clear user data
            self?.user = nil
            self?.registrationCompleted = false
            
            completion?()
        }
    }
}
