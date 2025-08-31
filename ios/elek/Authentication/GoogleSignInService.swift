import Foundation
import GoogleSignIn

class GoogleSignInService {

    static let shared = GoogleSignInService()

    private init() {}

    func configure() {
        guard let clientID = ProcessInfo.processInfo.environment["GOOGLE_CLIENT_ID"] else {
            fatalError("Google Client ID not found in environment variables")
        }

        let config = GIDConfiguration(clientID: clientID)
        GIDSignIn.sharedInstance.configuration = config
    }
}
