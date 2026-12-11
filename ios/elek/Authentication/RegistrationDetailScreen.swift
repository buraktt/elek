import SwiftUI

struct RegistrationDetailScreen: View {
    @EnvironmentObject var userStore: UserStore
    @State private var name = ""
    @State private var birthday = Date()
    @State private var errorMessage: String?
    @State private var isLoading = false
    @State private var didPrefill = false

    var isFormValid: Bool {
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let calendar = Calendar.current
        let eighteenYearsAgo = calendar.date(byAdding: .year, value: -18, to: Date())!
        return !trimmedName.isEmpty && birthday <= Date() && birthday <= eighteenYearsAgo
    }

    var body: some View {
        ScrollView {
            ElekScreenHeader(
                title: LocalizedStrings.RegistrationDetail.completeRegistration,
                accent: ElekColor.blue
            )

            VStack(spacing: ElekSpacing.lg) {
                PastelCard(tone: ElekColor.surface) {
                    fieldLabel(LocalizedStrings.RegistrationDetail.nameLabel)
                    TextField("", text: $name)
                        .font(.elekBody)
                        .foregroundColor(ElekColor.ink)
                        .padding(.horizontal, ElekSpacing.lg)
                        .padding(.vertical, ElekSpacing.md)
                        .background(
                            RoundedRectangle(cornerRadius: ElekRadius.button)
                                .fill(ElekColor.surfaceMuted)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: ElekRadius.button)
                                .stroke(ElekColor.hairline, lineWidth: 1)
                        )
                        .autocapitalization(.none)
                        .disableAutocorrection(true)
                        .onChange(of: name) {
                            validateForm()
                        }
                }

                PastelCard(tone: ElekColor.surface) {
                    fieldLabel(LocalizedStrings.RegistrationDetail.birthdayLabel)
                    DatePicker("", selection: $birthday, displayedComponents: .date)
                        .datePickerStyle(GraphicalDatePickerStyle())
                        .tint(ElekColor.pinkDeep)
                        .padding(ElekSpacing.sm)
                        .background(
                            RoundedRectangle(cornerRadius: ElekRadius.button)
                                .fill(ElekColor.surfaceMuted)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: ElekRadius.button)
                                .stroke(ElekColor.hairline, lineWidth: 1)
                        )
                        .onChange(of: birthday) {
                            validateForm()
                        }
                }

                if let errorMessage = errorMessage {
                    Text(errorMessage)
                        .font(.elekBodySmall)
                        .foregroundColor(ElekColor.error)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }

                RaisedButton(
                    title: isLoading ? LocalizedStrings.Common.submitting : LocalizedStrings.Common.submit,
                    backgroundColor: ElekColor.pink
                ) {
                    submit()
                }
                .disabled(!isFormValid || isLoading)
                .opacity(isFormValid && !isLoading ? 1 : 0.6)
            }
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.bottom, ElekSpacing.xl)
        }
        .scrollDismissesKeyboard(.interactively)
        .elekCanvas()
        // The header inside the content owns the title.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            // The server stores the name from Google or Apple when the account is created; prefill it once.
            if !didPrefill {
                name = userStore.user?.name ?? ""
                didPrefill = true
            }
        }
    }

    /// Field caption above an input: quiet ink above the control.
    private func fieldLabel(_ text: String) -> some View {
        Text(text)
            .font(.elekCaption)
            .foregroundColor(ElekColor.inkSoft)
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
                case let .success(user):
                    userStore.user = user
                // registrationCompleted flag removed; routing uses server-provided `state`
                case let .failure(error):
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
