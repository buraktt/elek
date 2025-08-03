import Foundation

struct Config {
    static var apiUrl: String {
        return Environment.variable(named: "API_URL") ?? "https://your-api-url.com"
    }
}
