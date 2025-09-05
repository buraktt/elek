import Foundation
import UserNotifications
import FirebaseMessaging
import FirebaseCore
import UIKit

class NotificationManager: NSObject, ObservableObject {
    static let shared = NotificationManager()
    
    @Published var fcmToken: String?
    
    private override init() {
        super.init()
        print("NotificationManager initialized")
        #if targetEnvironment(simulator)
        print("Running on simulator - FCM tokens may not work properly")
        #endif
        setupNotifications()
        listenForToken()
    }
    
    private func setupNotifications() {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            print("Notification authorization status: \(settings.authorizationStatus.rawValue)")
            
            switch settings.authorizationStatus {
            case .authorized:
                print("Notifications already authorized")
                DispatchQueue.main.async {
                    UIApplication.shared.registerForRemoteNotifications()
                }
            case .denied:
                print("Notifications denied by user")
            case .notDetermined:
                print("Requesting notification permission")
                UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, error in
                    if let error = error {
                        print("Error requesting notification permission: \(error)")
                    }
                    
                    if granted {
                        print("Notification permission granted")
                        DispatchQueue.main.async {
                            UIApplication.shared.registerForRemoteNotifications()
                        }
                    } else {
                        print("Notification permission denied")
                    }
                }
            case .provisional:
                print("Provisional notification permission")
                DispatchQueue.main.async {
                    UIApplication.shared.registerForRemoteNotifications()
                }
            case .ephemeral:
                print("Ephemeral notification permission")
                DispatchQueue.main.async {
                    UIApplication.shared.registerForRemoteNotifications()
                }
            @unknown default:
                print("Unknown notification authorization status")
            }
        }
    }
    
    private func listenForToken() {
        NotificationCenter.default.addObserver(self, selector: #selector(tokenReceived(_:)), name: .fcmTokenReceived, object: nil)
    }
    
    @objc private func tokenReceived(_ notification: Notification) {
        if let token = notification.userInfo?["token"] as? String {
            print("Received FCM token: \(token)")
            fcmToken = token
            registerDeviceIfLoggedIn()
        }
    }
    
    func requestPermissionAndRegister() {
        print("Requesting notification permission and registering for remote notifications")
        setupNotifications()
        // Also try to get current token
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
            self.getCurrentFCMToken()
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
            case .failure(let error):
                print("Failed to register device: \(error)")
            }
        }
    }
    
    func registerDevice() {
        registerDeviceIfLoggedIn()
    }
}
