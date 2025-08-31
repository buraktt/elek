import Foundation

struct Config {
    static var apiUrl: String {
        return Environment.variable(named: "API_URL") ?? ""
    }
    
    static var googleClientId: String {
        return Environment.variable(named: "GOOGLE_CLIENT_ID") ?? ""
    }
}
