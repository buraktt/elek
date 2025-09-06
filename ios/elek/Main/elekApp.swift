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
        
        // Check if the app was launched from a notification
        if let notification = launchOptions?[.remoteNotification] as? [String: AnyObject] {
            print("App launched from notification: \(notification)")
            if let type = notification["type"] as? String, type == "chat_message", let chatId = notification["chatId"] as? String {
                print("Chat notification received at launch for chatId: \(chatId)")
                NavigationState.shared.chatIdToNavigate = chatId
            }
        }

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
        
        let userInfo = notification.request.content.userInfo

        // Handle chat notifications
        if let type = userInfo["type"] as? String, type == "chat_message",
           let chatId = userInfo["chatId"] as? String {
            print("Chat notification received for chatId: \(chatId)")
            
            // Check if user is currently viewing this chat
            if NavigationState.shared.currentChatId == chatId {
                print("User is currently viewing this chat, suppressing notification and refreshing messages")
                // Suppress the notification
                completionHandler([])
                // Post notification to refresh messages
                NotificationCenter.default.post(name: .refreshChatMessages, object: nil, userInfo: ["chatId": chatId])
                return
            }
        }
        
        // Handle image in notification
        if let imageUrlString = userInfo["image"] as? String, let imageUrl = URL(string: imageUrlString) {
            downloadImage(from: imageUrl) { attachment in
                let content = UNMutableNotificationContent()
                content.title = notification.request.content.title
                content.body = notification.request.content.body
                content.sound = .default
                if let attachment = attachment {
                    content.attachments = [attachment]
                }
                let request = UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil)
                UNUserNotificationCenter.current().add(request)
                completionHandler([]) // Suppress original notification
            }
        } else {
            // Show notification for other cases
            completionHandler([.banner, .list, .badge, .sound])
        }
    }

    private func downloadImage(from url: URL, completion: @escaping (UNNotificationAttachment?) -> Void) {
        let task = URLSession.shared.dataTask(with: url) { (data, response, error) in
            guard let data = data, let response = response, error == nil else {
                completion(nil)
                return
            }

            let fileManager = FileManager.default
            let tmpSubFolderName = ProcessInfo.processInfo.globallyUniqueString
            let tmpSubFolderURL = URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent(tmpSubFolderName, isDirectory: true)

            do {
                try fileManager.createDirectory(at: tmpSubFolderURL, withIntermediateDirectories: true, attributes: nil)
                let fileURL = tmpSubFolderURL.appendingPathComponent(response.suggestedFilename ?? url.lastPathComponent)
                try data.write(to: fileURL)
                let attachment = try UNNotificationAttachment(identifier: "image", url: fileURL, options: nil)
                completion(attachment)
            } catch {
                print("Error downloading image: \(error)")
                completion(nil)
            }
        }
        task.resume()
    }
    
    // Handle notification tap
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        print("Notification tapped: \(response.notification.request.content.title)")
        
        let userInfo = response.notification.request.content.userInfo
        if let type = userInfo["type"] as? String, type == "chat_message", let chatId = userInfo["chatId"] as? String {
            print("Chat notification tapped for chatId: \(chatId)")
            NavigationState.shared.chatIdToNavigate = chatId
        }
        
        completionHandler()
    }
}

extension Notification.Name {
    static let fcmTokenReceived = Notification.Name("fcmTokenReceived")
    static let chatNotificationTapped = Notification.Name("chatNotificationTapped")
    static let refreshChatMessages = Notification.Name("refreshChatMessages")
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
