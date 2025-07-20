import SwiftUI

struct RegistrationDetailScreen: View {
    @EnvironmentObject var userStore: UserStore
    @State private var name = ""
    @State private var birthday = Date()
    @State private var orientation = "mf"
    @State private var errorMessage: String?

    let orientationOptions = ["mf", "fm", "mm", "ff", "mb", "fb", "nd"]

    var body: some View {
        VStack {
            Text(LocalizedStrings.RegistrationDetail.completeRegistration)
                .font(.largeTitle)
                .padding()

            TextField(LocalizedStrings.RegistrationDetail.namePlaceholder, text: $name)
                .padding()
                .autocapitalization(.words)

            DatePicker(LocalizedStrings.RegistrationDetail.birthday, selection: $birthday, displayedComponents: .date)
                .datePickerStyle(GraphicalDatePickerStyle())
                .padding()

            Picker(LocalizedStrings.RegistrationDetail.orientation, selection: $orientation) {
                ForEach(orientationOptions, id: \.self) {
                    Text($0)
                }
            }
            .pickerStyle(SegmentedPickerStyle())
            .padding()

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
            .padding()
        }
    }

    func submit() {
        let dateFormatter = ISO8601DateFormatter()
        dateFormatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let birthdayString = dateFormatter.string(from: birthday)

        let updateInfo = ["name": name, "birthdate": birthdayString, "orientation": orientation]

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
