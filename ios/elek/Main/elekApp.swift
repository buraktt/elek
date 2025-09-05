//
//  elekApp.swift
//  elek
//
//  Created by Burak Topbaştekin on 12.07.25.
//

import SwiftUI
import GoogleSignIn
import FirebaseCore
import FirebaseMessaging
import UserNotifications

class AppDelegate: NSObject, UIApplicationDelegate, MessagingDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey : Any]? = nil) -> Bool {
        print("AppDelegate: didFinishLaunchingWithOptions")
        FirebaseApp.configure()
        print("Firebase configured")
        
        Messaging.messaging().delegate = self
        UNUserNotificationCenter.current().delegate = self
        
        return true
    }
    
    func messaging(_ messaging: Messaging, didReceiveRegistrationToken fcmToken: String?) {
        print("Firebase registration token received: \(String(describing: fcmToken))")
        NotificationCenter.default.post(name: .fcmTokenReceived, object: nil, userInfo: ["token": fcmToken ?? ""])
    }
    
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        print("Successfully registered for remote notifications")
        Messaging.messaging().apnsToken = deviceToken
    }
    
    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        print("Failed to register for remote notifications: \(error)")
    }
    
    // Handle notification when app is in foreground
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        print("Received notification in foreground: \(notification.request.content.title)")
        completionHandler([.alert, .badge, .sound])
    }
    
    // Handle notification tap
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        print("Notification tapped: \(response.notification.request.content.title)")
        
        let userInfo = response.notification.request.content.userInfo
        if let type = userInfo["type"] as? String, type == "chat_message" {
            print("Chat notification tapped")
            NotificationCenter.default.post(name: .chatNotificationTapped, object: nil, userInfo: userInfo)
        }
        
        completionHandler()
    }
}

extension Notification.Name {
    static let fcmTokenReceived = Notification.Name("fcmTokenReceived")
    static let chatNotificationTapped = Notification.Name("chatNotificationTapped")
}

@main
struct elekApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    
    init() {
        // Configure Google Sign-In with additional scopes
        var config = GIDConfiguration(clientID: Config.googleClientId)
        GIDSignIn.sharedInstance.configuration = config
        print("ENV: \(Environment.variable(named: "ENV") ?? "N/A")")
    }
    
    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(UserStore.shared)
                .onOpenURL { url in
                    GIDSignIn.sharedInstance.handle(url)
                }
        }
    }
}
