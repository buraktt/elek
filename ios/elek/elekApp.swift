//
//  elekApp.swift
//  elek
//
//  Created by Burak Topbaştekin on 12.07.25.
//

import SwiftUI

@main
struct elekApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(UserStore.shared)
        }
    }
}
