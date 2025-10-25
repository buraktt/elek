import SwiftUI

struct RegistrationDetailScreen: View {
    @EnvironmentObject var userStore: UserStore
    @State private var name = ""
    @State private var birthday = Date()
    @State private var errorMessage: String?
    @State private var isLoading = false

    var isFormValid: Bool {
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let calendar = Calendar.current
        let eighteenYearsAgo = calendar.date(byAdding: .year, value: -18, to: Date())!
        return !trimmedName.isEmpty && birthday <= Date() && birthday <= eighteenYearsAgo
    }

    var body: some View {
        ZStack {
            Color(.systemGroupedBackground).edgesIgnoringSafeArea(.all)
            VStack(spacing: 20) {
                Text(LocalizedStrings.RegistrationDetail.completeRegistration)
                    .font(.title)
                    .foregroundColor(.primary)
                    .multilineTextAlignment(.center)
                    .padding(.top, 50)

                VStack(alignment: .leading, spacing: 15) {
                    Text(LocalizedStrings.RegistrationDetail.nameLabel)
                        .font(.headline)
                        .foregroundColor(.secondary)
                    TextField("", text: $name)
                        .padding()
                        .background(Color(.secondarySystemBackground))
                        .cornerRadius(10)
                        .overlay(
                            RoundedRectangle(cornerRadius: 10)
                                .stroke(Color(.separator), lineWidth: 1)
                        )
                        .autocapitalization(.none)
                        .disableAutocorrection(true)
                        .onChange(of: name) {
                            validateForm()
                        }
                }
                .padding(.horizontal)

                VStack(alignment: .leading, spacing: 15) {
                    Text(LocalizedStrings.RegistrationDetail.birthdayLabel)
                        .font(.headline)
                        .foregroundColor(.secondary)
                    DatePicker("", selection: $birthday, displayedComponents: .date)
                        .datePickerStyle(GraphicalDatePickerStyle())
                        .padding()
                        .background(Color(.secondarySystemBackground))
                        .cornerRadius(10)
                        .overlay(
                            RoundedRectangle(cornerRadius: 10)
                                .stroke(Color(.separator), lineWidth: 1)
                        )
                        .onChange(of: birthday) {
                            validateForm()
                        }
                }
                .padding(.horizontal)

                if let errorMessage = errorMessage {
                    Text(errorMessage)
                        .foregroundColor(.red)
                        .font(.caption)
                        .padding(.horizontal)
                }

                Button(action: {
                    submit()
                }) {
                    Text(isLoading ? LocalizedStrings.Common.submitting : LocalizedStrings.Common.submit)
                        .font(.headline)
                        .foregroundColor(.white)
                        .padding()
                        .frame(maxWidth: .infinity)
                        .background(Color.blue)
                        .cornerRadius(15)
                        .shadow(radius: 5)
                }
                .padding(.horizontal)
                .disabled(!isFormValid || isLoading)

                Spacer()
            }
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

        isLoading = true

        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)

        let dateFormatter = ISO8601DateFormatter()
        dateFormatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let birthdayString = dateFormatter.string(from: birthday)

        let updateInfo = ["name": trimmedName, "birthdate": birthdayString]

        ApiService.shared.updateUserInfo(updateInfo: updateInfo) { result in
            DispatchQueue.main.async {
                isLoading = false
                switch result {
                case .success(let user):
                    userStore.user = user
                    // registrationCompleted flag removed; routing uses server-provided `state`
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
