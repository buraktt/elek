import Foundation

struct Config {
    static var apiUrl: String {
        return AppEnvironment.variable(named: "API_URL") ?? ""
    }
    
    static var googleClientId: String {
        return AppEnvironment.variable(named: "GOOGLE_CLIENT_ID") ?? ""
    }
}
