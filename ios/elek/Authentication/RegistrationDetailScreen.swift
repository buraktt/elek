import SwiftUI

struct RegistrationDetailScreen: View {
    @EnvironmentObject var userStore: UserStore
    @State private var name = ""
    @State private var birthday = Date()
    @State private var errorMessage: String?

    var isFormValid: Bool {
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let calendar = Calendar.current
        let eighteenYearsAgo = calendar.date(byAdding: .year, value: -18, to: Date())!
        return !trimmedName.isEmpty && birthday <= Date() && birthday <= eighteenYearsAgo
    }

    var body: some View {
        VStack {
            Text(LocalizedStrings.RegistrationDetail.completeRegistration)
                .font(.largeTitle)
                .padding()

            TextField(LocalizedStrings.RegistrationDetail.namePlaceholder, text: $name)
                .padding()
                // .autocapitalization(.words)
                .onChange(of: name) { _ in
                    validateForm()
                }

            DatePicker(LocalizedStrings.RegistrationDetail.birthday, selection: $birthday, displayedComponents: .date)
                .datePickerStyle(GraphicalDatePickerStyle())
                .padding()
                .onChange(of: birthday) { _ in
                    validateForm()
                }

            if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
                    .padding()
            }

            Button(action: {
                submit()
            }) {
                Text(LocalizedStrings.RegistrationDetail.submit)
                    .font(.headline)
                    .foregroundColor(.white)
                    .padding()
                    .frame(width: 220, height: 60)
                    .background(Color.blue)
                    .cornerRadius(15.0)
            }
            .disabled(!isFormValid)
            .padding()
        }
    }

    func validateForm() {
        errorMessage = nil
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmedName.isEmpty {
            errorMessage = "Name is required"
            return
        }
        if birthday > Date() {
            errorMessage = "Birthday cannot be in the future"
            return
        }
        let calendar = Calendar.current
        let eighteenYearsAgo = calendar.date(byAdding: .year, value: -18, to: Date())!
        if birthday > eighteenYearsAgo {
            errorMessage = "You must be at least 18 years old"
            return
        }
    }

    func submit() {
        validateForm()
        if errorMessage != nil {
            return
        }

        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)

        let dateFormatter = ISO8601DateFormatter()
        dateFormatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let birthdayString = dateFormatter.string(from: birthday)

        let updateInfo = ["name": trimmedName, "birthdate": birthdayString]

        ApiService.shared.updateUserInfo(updateInfo: updateInfo) { result in
            DispatchQueue.main.async {
                switch result {
                case .success(let user):
                    userStore.user = user
                    userStore.registrationCompleted = true
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }
}

struct RegistrationDetailScreen_Previews: PreviewProvider {
    static var previews: some View {
        RegistrationDetailScreen()
            .environmentObject(UserStore())
    }
}
