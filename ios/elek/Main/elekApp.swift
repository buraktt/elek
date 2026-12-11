//
//  elekApp.swift
//  elek
//
//  Created by Burak Topbaştekin on 12.07.25.
//

import FirebaseCore
import FirebaseMessaging
import GoogleSignIn
import SwiftUI
import UserNotifications

class AppDelegate: NSObject, UIApplicationDelegate, MessagingDelegate, UNUserNotificationCenterDelegate {
    var blurView: UIVisualEffectView?
    func application(_: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        FirebaseApp.configure()
        Messaging.messaging().delegate = self
        UNUserNotificationCenter.current().delegate = self

        // Check if the app was launched from a notification
        if let notification = launchOptions?[.remoteNotification] as? [String: AnyObject] {
            print("App launched from notification: \(notification)")
            if let type = notification["type"] as? String, type == "chat_message", let chatId = notification["chatId"] as? String {
                print("Chat notification received at launch for chatId: \(chatId)")
                NavigationState.shared.chatIdToNavigate = chatId
            }
        }

        // added for bluring app in preview
        NotificationCenter.default.addObserver(self, selector: #selector(willResignActive), name: UIApplication.willResignActiveNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(didBecomeActive), name: UIApplication.didBecomeActiveNotification, object: nil)

        return true
    }

    @objc func willResignActive() {
        if let windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
           let window = windowScene.windows.first
        {
            let blurEffect = UIBlurEffect(style: .regular)
            blurView = UIVisualEffectView(effect: blurEffect)
            blurView?.frame = window.bounds
            blurView?.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            window.addSubview(blurView!)
        }
    }

    @objc func didBecomeActive() {
        blurView?.removeFromSuperview()
        blurView = nil
    }

    func messaging(_: Messaging, didReceiveRegistrationToken fcmToken: String?) {
        print("Firebase registration token received: \(String(describing: fcmToken))")
        NotificationCenter.default.post(name: .fcmTokenReceived, object: nil, userInfo: ["token": fcmToken ?? ""])
    }

    func application(_: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        print("Successfully registered for remote notifications")
        Messaging.messaging().apnsToken = deviceToken
    }

    func application(_: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        print("Failed to register for remote notifications: \(error)")
    }

    /// Handle notification when app is in foreground
    func userNotificationCenter(
        _: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        let userInfo = notification.request.content.userInfo

        // Handle chat notifications
        if let type = userInfo["type"] as? String, type == "chat_message",
           let chatId = userInfo["chatId"] as? String
        {
            // Prepare chat list update data
            var notificationUserInfo: [AnyHashable: Any] = ["chatId": chatId]

            // Extract message content from APS alert
            if let aps = userInfo["aps"] as? [String: Any],
               let alert = aps["alert"] as? [String: Any],
               let body = alert["body"] as? String
            {
                notificationUserInfo["messageContent"] = body
            }

            // Extract or generate timestamp
            let updatedAt = (userInfo["updatedAt"] as? String)
                ?? (userInfo["timestamp"] as? String)
                ?? (userInfo["createdAt"] as? String)
                ?? ISO8601DateFormatter().string(from: Date())
            notificationUserInfo["updatedAt"] = updatedAt

            // Check if user is currently viewing this chat
            if NavigationState.shared.currentChatId == chatId {
                // Suppress notification and refresh messages in ChatDetailScreen
                completionHandler([])
                NotificationCenter.default.post(name: .refreshChatMessages, object: nil, userInfo: ["chatId": chatId])
                // Also update the chat list so it has latest info when user goes back
                NotificationCenter.default.post(name: .updateChatList, object: nil, userInfo: notificationUserInfo)
                return
            }

            // If user is on ChatScreen but not viewing this specific chat, update the chat list
            if NavigationState.shared.selectedTab == .chat {
                NotificationCenter.default.post(name: .updateChatList, object: nil, userInfo: notificationUserInfo)
                completionHandler([.banner, .list, .badge, .sound])
                return
            }

            // User is on a different tab, still post the update so when they return to ChatScreen
            // the observer will know to refresh
            NotificationCenter.default.post(name: .updateChatList, object: nil, userInfo: notificationUserInfo)
        }

        completionHandler([.banner, .list, .badge, .sound])
    }

    /// Handle notification tap
    func userNotificationCenter(
        _: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        print("Notification tapped: \(response.notification.request.content.title)")
        print("Notification response: \(response)")
        let userInfo = response.notification.request.content.userInfo
        if let type = userInfo["type"] as? String, type == "chat_message", let chatId = userInfo["chatId"] as? String {
            print("Chat notification tapped for chatId: \(chatId)")
            NavigationState.shared.selectedTab = .chat
            if NavigationState.shared.currentChatId != chatId {
                NavigationState.shared.chatIdToNavigate = chatId
            } else {
                NotificationCenter.default.post(name: .refreshChatMessages, object: nil, userInfo: ["chatId": chatId])
            }
        }

        completionHandler()
    }
}

extension Notification.Name {
    static let fcmTokenReceived = Notification.Name("fcmTokenReceived")
    static let chatNotificationTapped = Notification.Name("chatNotificationTapped")
    static let refreshChatMessages = Notification.Name("refreshChatMessages")
    static let updateChatList = Notification.Name("updateChatList")
}

@main
struct elekApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate

    init() {
        ElekAppearance.configure()
        // Configure Google Sign-In with additional scopes
        let config = GIDConfiguration(clientID: Config.googleClientId)
        GIDSignIn.sharedInstance.configuration = config
        print("ENV: \(AppEnvironment.variable(named: "ENV") ?? "N/A")")
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(UserStore.shared)
                .environmentObject(CategoryStore.shared)
                .environmentObject(NavigationState.shared)
                .onAppear {
                    KeyboardDismissTapHandler.shared.install()
                }
                .onOpenURL { url in
                    GIDSignIn.sharedInstance.handle(url)
                }
        }
    }
}
