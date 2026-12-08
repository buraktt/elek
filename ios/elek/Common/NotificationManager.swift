import FirebaseCore
import FirebaseMessaging
import Foundation
import UIKit
import UserNotifications

class NotificationManager: NSObject, ObservableObject {
    static let shared = NotificationManager()

    @Published var fcmToken: String?

    override private init() {
        super.init()
        print("NotificationManager initialized")
        #if targetEnvironment(simulator)
            print("Running on simulator - FCM tokens may not work properly")
        #endif
        // Permission is not requested at app launch. ContentView calls `requestPermissionAndRegister`
        // once the user is logged in and loaded; `requestPermission` serves the communication settings.
        listenForToken()
    }

    private func setupNotifications() {
        // Deprecated: logic moved to checkNotificationAuthorization(allowRequest:completion:)
        // kept for backward compatibility but delegate to the unified handler.
        checkNotificationAuthorization(allowRequest: true) { _ in }
    }

    private func listenForToken() {
        NotificationCenter.default.addObserver(self, selector: #selector(tokenReceived(_:)), name: .fcmTokenReceived, object: nil)
    }

    @objc private func tokenReceived(_ notification: Notification) {
        if let token = notification.userInfo?["token"] as? String, !token.isEmpty {
            print("Received FCM token: \(token)")
            fcmToken = token
            registerDeviceIfLoggedIn()
        }
    }

    func requestPermissionAndRegister() {
        print("Requesting notification permission and registering for remote notifications")
        checkNotificationAuthorization(allowRequest: true) { granted in
            if granted {
                // getCurrentFCMToken is already called on granted in the unified handler
            } else {
                print("User did not grant notification permission via requestPermissionAndRegister")
            }
        }
    }

    /// Request notification permission and call completion with the result (granted = true)
    func requestPermission(completion: @escaping (Bool) -> Void) {
        checkNotificationAuthorization(allowRequest: true, completion: completion)
    }

    /// Unified handler: checks current notification settings and optionally requests permission.
    /// - Parameters:
    ///   - allowRequest: if true, will call requestAuthorization when status is notDetermined.
    ///   - completion: called with true when permission is available (authorized/provisional/ephemeral), false otherwise.
    private func checkNotificationAuthorization(allowRequest: Bool, completion: @escaping (Bool) -> Void) {
        UNUserNotificationCenter.current().getNotificationSettings { [weak self] settings in
            print("Notification authorization status: \(settings.authorizationStatus.rawValue)")

            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                print("Notifications already authorized or provisional/ephemeral")
                DispatchQueue.main.async {
                    UIApplication.shared.registerForRemoteNotifications()
                    // The token delegate only fires when the token changes, so fetch it explicitly
                    // to register this device after a fresh login.
                    self?.getCurrentFCMToken()
                    completion(true)
                }

            case .denied:
                print("Notifications denied by user")
                DispatchQueue.main.async { completion(false) }

            case .notDetermined:
                if allowRequest {
                    print("Requesting notification permission (unified)")
                    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, error in
                        if let error = error {
                            print("Error requesting notification permission: \(error)")
                        }

                        if granted {
                            print("Notification permission granted (unified)")
                            DispatchQueue.main.async {
                                UIApplication.shared.registerForRemoteNotifications()
                                self?.getCurrentFCMToken()
                                completion(true)
                            }
                        } else {
                            print("Notification permission denied (unified)")
                            DispatchQueue.main.async { completion(false) }
                        }
                    }
                } else {
                    print("Not requesting notification permission (notDetermined and allowRequest=false)")
                    DispatchQueue.main.async { completion(false) }
                }

            @unknown default:
                print("Unknown notification authorization status")
                DispatchQueue.main.async { completion(false) }
            }
        }
    }

    func debugTokenRetrieval() {
        print("=== DEBUG: Starting token retrieval ===")
        checkFirebaseConfiguration()
        getCurrentFCMToken()
        print("=== DEBUG: Token retrieval initiated ===")
    }

    func checkFirebaseConfiguration() {
        if FirebaseApp.app() != nil {
            print("Firebase is properly configured")
        } else {
            print("Firebase is not configured")
        }

        print("FCM token: \(fcmToken ?? "nil")")
    }

    func getCurrentFCMToken() {
        Messaging.messaging().token { token, error in
            if let error = error {
                print("Error getting FCM token: \(error)")
            } else if let token = token {
                print("Current FCM token: \(token)")
                self.fcmToken = token
                self.registerDeviceIfLoggedIn()
            }
        }
    }

    private func registerDeviceIfLoggedIn() {
        guard let token = fcmToken, TokenStorage.shared.getAccessToken() != nil else { return }

        let deviceId = UIDevice.current.identifierForVendor?.uuidString ?? "unknown"
        ApiService.shared.registerDevice(deviceToken: token, deviceId: deviceId, platform: "ios") { result in
            switch result {
            case .success:
                print("Device registered successfully")
            case let .failure(error):
                print("Failed to register device: \(error)")
            }
        }
    }

    func registerDevice() {
        registerDeviceIfLoggedIn()
    }
}
