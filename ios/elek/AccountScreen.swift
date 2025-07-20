import SwiftUI

struct AccountScreen: View {
    @EnvironmentObject var userStore: UserStore
    @Binding var isLoggedIn: Bool

    var body: some View {
        NavigationView {
            VStack {
                // Profile Image Placeholder
                Image(systemName: "person.circle.fill")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 100, height: 100)
                    .foregroundColor(.gray)
                    .padding()

                // User's Name and Age
                if let user = userStore.user {
                    Text(user.name)
                        .font(.title)
                    if let birthday = user.birthday, let age = calculateAge(from: birthday) {
                        Text("Age: \(age)")
                            .font(.subheadline)
                    }
                }

                // List with Navigation Links
                List {
                    NavigationLink(destination: CategorySelectionScreen()) {
                        Text("Categories")
                    }
                    NavigationLink(destination: ChangePasswordScreen()) {
                        Text("Change Password")
                    }
                    NavigationLink(destination: DeleteAccountScreen()) {
                        Text("Delete Account")
                    }
                    Button(action: {
                        TokenStorage.shared.clearTokens()
                        isLoggedIn = false
                        userStore.user = nil
                    }) {
                        Text("Logout")
                            .foregroundColor(.red)
                    }
                }
            }
            .navigationTitle("Account")
        }
    }

    private func calculateAge(from birthdayString: String) -> Int? {
        let dateFormatter = DateFormatter()
        dateFormatter.dateFormat = "yyyy-MM-dd"
        if let birthday = dateFormatter.date(from: birthdayString) {
            let calendar = Calendar.current
            let ageComponents = calendar.dateComponents([.year], from: birthday, to: Date())
            return ageComponents.year
        }
        return nil
    }
}

struct AccountScreen_Previews: PreviewProvider {
    static var previews: some View {
        AccountScreen(isLoggedIn: .constant(true))
            .environmentObject(UserStore.shared)
    }
}
