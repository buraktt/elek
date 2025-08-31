//
//  elekApp.swift
//  elek
//
//  Created by Burak Topbaştekin on 12.07.25.
//

import SwiftUI

import SwiftUI

@main
struct elekApp: App {

    init() {
        GoogleSignInService.shared.configure()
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
