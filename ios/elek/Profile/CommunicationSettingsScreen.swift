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
        Form {
            Section(header: Text(LocalizedStrings.Communication.chatThresholdHeader)) {
                VStack(alignment: .leading) {
                    Slider(value: $chatThreshold, in: 0...100, step: 1)
                    Text("\(Int(chatThreshold))")
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                }
            }

            Section(header: Text(LocalizedStrings.Communication.notificationsHeader)) {
                Toggle(isOn: $notifyOnPublish) {
                    Text(LocalizedStrings.Communication.notifyOnPublish)
                }
                Toggle(isOn: $notifyOnFollow) {
                    Text(LocalizedStrings.Communication.notifyOnFollow)
                }
                Toggle(isOn: $notifyOnReply) {
                    Text(LocalizedStrings.Communication.notifyOnReply)
                }
            }

            if let errorMessage = errorMessage {
                Section {
                    Text(errorMessage)
                        .foregroundColor(.red)
                }
            }

            Section {
                Button(action: save) {
                    Text(saving ? LocalizedStrings.Common.submitting : LocalizedStrings.Common.submit)
                        .font(.headline)
                        .foregroundColor(.white)
                        .padding()
                        .frame(maxWidth: .infinity)
                        .background(Color.blue)
                        .cornerRadius(15)
                        .shadow(radius: 5)
                }
                .padding(.horizontal)
                .disabled(saving)
                .listRowInsets(EdgeInsets())
                .listRowBackground(Color.clear)
            }
        }
        .navigationTitle(LocalizedStrings.Communication.screenTitle)
        .onAppear {
            loadFromStore()
        }
        .onReceive(userStore.$user) { _ in
            loadFromStore()
        }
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
        ApiService.shared.updateCommunicationSettings(chatThreshold: Int(chatThreshold), notifyOnPublish: notifyOnPublish, notifyOnFollow: notifyOnFollow, notifyOnReply: notifyOnReply, isOnboarding: true) { result in
            DispatchQueue.main.async {
                self.saving = false
                switch result {
                case .success(let updatedUser):
                    self.userStore.user = updatedUser
                    self.presentationMode.wrappedValue.dismiss()
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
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
