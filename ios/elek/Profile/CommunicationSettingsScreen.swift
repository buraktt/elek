import SwiftUI

struct CommunicationSettingsScreen: View {
    @EnvironmentObject var userStore: UserStore
    @Environment(\.presentationMode) var presentationMode

    @State private var chatThreshold: Double = 50
    @State private var notifyOnPublish: Bool = true
    @State private var notifyOnFollow: Bool = true
    @State private var notifyOnReply: Bool = true
    @State private var saving: Bool = false
    @State private var errorMessage: String?

    var body: some View {
        VStack(spacing: 0) {
            ElekScreenHeader(title: LocalizedStrings.Communication.screenTitle, accent: ElekColor.blue)

            ScrollView {
                VStack(spacing: ElekSpacing.md) {
                    sectionPill(LocalizedStrings.Communication.chatThresholdHeader)
                    PastelCard(tone: ElekColor.surface) {
                        HStack(spacing: ElekSpacing.md) {
                            Slider(value: $chatThreshold, in: 0 ... 100, step: 1)
                                .tint(ElekColor.pinkDeep)
                            PastelPill(text: "\(Int(chatThreshold))", tone: ElekColor.pinkSoft)
                        }
                    }

                    sectionPill(LocalizedStrings.Communication.notificationsHeader)
                    PastelCard(tone: ElekColor.surface) {
                        VStack(spacing: ElekSpacing.md) {
                            toggleRow(LocalizedStrings.Communication.notifyOnPublish, isOn: $notifyOnPublish, tone: ElekColor.pinkDeep)
                            hairlineDivider
                            toggleRow(LocalizedStrings.Communication.notifyOnFollow, isOn: $notifyOnFollow, tone: ElekColor.blueDeep)
                            hairlineDivider
                            toggleRow(LocalizedStrings.Communication.notifyOnReply, isOn: $notifyOnReply, tone: ElekColor.pinkDeep)
                        }
                    }

                    if let errorMessage = errorMessage {
                        PastelCard(tone: ElekColor.peachMist) {
                            Text(errorMessage)
                                .font(.elekBody)
                                .foregroundColor(ElekColor.error)
                        }
                    }

                    RaisedButton(
                        title: saving ? LocalizedStrings.Common.submitting : LocalizedStrings.Common.submit,
                        backgroundColor: ElekColor.pink
                    ) {
                        save()
                    }
                    .disabled(saving)
                    .opacity(saving ? 0.6 : 1)
                    .padding(.top, ElekSpacing.sm)
                }
                .padding(.horizontal, ElekSpacing.lg)
                .padding(.bottom, ElekSpacing.xl)
            }
        }
        .elekCanvas()
        // Pushed screen: the bar keeps the back arrow, the header owns the title.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            loadFromStore()
        }
        .onReceive(userStore.$user) { _ in
            loadFromStore()
        }
    }

    /// Uppercase section label that opens a group of settings cards.
    private func sectionPill(_ text: String) -> some View {
        SectionLabel(text)
    }

    /// A setting row: ink label and a switch in the pink or blue pastel pair.
    private func toggleRow(_ title: String, isOn: Binding<Bool>, tone: Color) -> some View {
        Toggle(isOn: isOn) {
            Text(title)
                .font(.elekRowTitle)
                .foregroundColor(ElekColor.ink)
                .multilineTextAlignment(.leading)
        }
        .toggleStyle(SwitchToggleStyle())
        .tint(tone)
    }

    private var hairlineDivider: some View {
        Rectangle()
            .fill(ElekColor.hairline)
            .frame(height: 1)
    }

    private func loadFromStore() {
        guard let user = userStore.user else {
            return
        }

        // Use existing values if present, otherwise defaults
        if let threshold = user.chatThreshold {
            chatThreshold = Double(threshold)
        }
        notifyOnPublish = user.notifyOnPublish ?? notifyOnPublish
        notifyOnFollow = user.notifyOnFollow ?? notifyOnFollow
        notifyOnReply = user.notifyOnReply ?? notifyOnReply
    }

    private func save() {
        saving = true
        errorMessage = nil
        // If any notification toggle is enabled, ensure we have permission first
        let needsNotificationPermission = notifyOnPublish || notifyOnFollow || notifyOnReply

        func performUpdate() {
            ApiService.shared.updateCommunicationSettings(
                chatThreshold: Int(chatThreshold),
                notifyOnPublish: notifyOnPublish,
                notifyOnFollow: notifyOnFollow,
                notifyOnReply: notifyOnReply,
                isOnboarding: true
            ) { result in
                DispatchQueue.main.async {
                    self.saving = false
                    switch result {
                    case let .success(updatedUser):
                        self.userStore.user = updatedUser
                        self.presentationMode.wrappedValue.dismiss()
                    case let .failure(error):
                        self.errorMessage = error.localizedDescription
                    }
                }
            }
        }

        if needsNotificationPermission {
            NotificationManager.shared.requestPermission { granted in
                DispatchQueue.main.async {
                    if granted {
                        performUpdate()
                    } else {
                        // Permission denied: turn off the selected notification toggles
                        self.notifyOnPublish = false
                        self.notifyOnFollow = false
                        self.notifyOnReply = false
                        self.saving = false
                        self.errorMessage = LocalizedStrings.Communication.notificationsPermissionDeniedMessage ?? "Notifications permission is required to enable these settings."
                    }
                }
            }
        } else {
            performUpdate()
        }
    }
}

struct CommunicationSettingsScreen_Previews: PreviewProvider {
    static var previews: some View {
        NavigationView {
            CommunicationSettingsScreen()
                .environmentObject(UserStore.shared)
        }
    }
}
