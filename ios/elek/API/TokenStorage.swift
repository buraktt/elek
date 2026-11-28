import Foundation
import Security

class TokenStorage {
    static let shared = TokenStorage()
    private let service = "com.elek.tokens"

    private init() {}

    func storeTokens(accessToken: String, refreshToken: String) {
        let accessTokenData = Data(accessToken.utf8)
        let refreshTokenData = Data(refreshToken.utf8)

        let accessTokenQuery: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: "accessToken",
            kSecValueData as String: accessTokenData,
        ]

        let refreshTokenQuery: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: "refreshToken",
            kSecValueData as String: refreshTokenData,
        ]

        SecItemDelete(accessTokenQuery as CFDictionary)
        SecItemAdd(accessTokenQuery as CFDictionary, nil)

        SecItemDelete(refreshTokenQuery as CFDictionary)
        SecItemAdd(refreshTokenQuery as CFDictionary, nil)
    }

    func getAccessToken() -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: "accessToken",
            kSecReturnData as String: kCFBooleanTrue!,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]

        var dataTypeRef: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &dataTypeRef)

        if status == errSecSuccess, let data = dataTypeRef as? Data {
            return String(data: data, encoding: .utf8)
        }

        return nil
    }

    func getRefreshToken() -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: "refreshToken",
            kSecReturnData as String: kCFBooleanTrue!,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]

        var dataTypeRef: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &dataTypeRef)

        if status == errSecSuccess, let data = dataTypeRef as? Data {
            return String(data: data, encoding: .utf8)
        }

        return nil
    }

    func clearTokens() {
        let accessTokenQuery: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: "accessToken",
        ]

        let refreshTokenQuery: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: "refreshToken",
        ]

        SecItemDelete(accessTokenQuery as CFDictionary)
        SecItemDelete(refreshTokenQuery as CFDictionary)
    }
}
