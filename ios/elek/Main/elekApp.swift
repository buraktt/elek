//
//  elekApp.swift
//  elek
//
//  Created by Burak Topbaştekin on 12.07.25.
//

import SwiftUI
import GoogleSignIn

@main
struct elekApp: App {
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
