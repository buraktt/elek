import SwiftUI

struct AccountScreen: View {
    @EnvironmentObject var userStore: UserStore
    @Binding var isLoggedIn: Bool
    @State private var showingImagePicker = false
    @State private var sourceType: UIImagePickerController.SourceType = .photoLibrary
    @State private var showingActionSheet = false
    @State private var showingLogoutAlert = false

    var body: some View {
        NavigationView {
            VStack {
                NavigationLink(destination: ProfileView(userId: userStore.user!.id)) {
                    ZStack(alignment: .bottomTrailing) {
                        if let profileImage = userStore.user?.profileImage {
                            AsyncImage(url: URL(string: profileImage)) { image in
                                image.resizable()
                            } placeholder: {
                                Image(systemName: "person.circle.fill")
                                    .resizable()
                                    .scaledToFit()
                                    .frame(width: 200, height: 200)
                                    .foregroundColor(.gray)
                            }
                            .scaledToFill()
                            .frame(width: 200, height: 200)
                            .clipShape(Circle())
                        } else {
                            Image(systemName: "person.circle.fill")
                                .resizable()
                                .scaledToFit()
                                .frame(width: 200, height: 200)
                                .foregroundColor(.gray)
                        }
                        
                        Button(action: {
                            showingActionSheet = true
                        }) {
                            Image(systemName: "pencil.circle.fill")
                                .resizable()
                                .frame(width: 30, height: 30)
                                .foregroundColor(.accentColor)
                        }
                        .background(Color.white)
                        .clipShape(Circle())
                    }
                    .padding()
                    
                }
                if let user = userStore.user {
                    Text(user.name)
                        .font(.title)
                    if let birthday = user.birthday, let age = calculateAge(from: birthday) {
                        Text(String(format: LocalizedStrings.Account.age, age))
                            .font(.subheadline)
                    }
                }
                
                List {
                    NavigationLink(destination: FollowingScreen()) {
                        Text(LocalizedStrings.Following.followingTitle)
                    }
                    NavigationLink(destination: FollowedQuestionsScreen()) {
                        Text(LocalizedStrings.FollowedQuestions.title)
                    }
                    NavigationLink(destination: CategorySelectionScreen()) {
                        Text(LocalizedStrings.Account.categories)
                    }
                    NavigationLink(destination: BlockedUsersScreen()) {
                        Text(LocalizedStrings.BlockedUsers.blockedUsersTitle)
                    }
                    NavigationLink(destination: ChangePasswordScreen()) {
                        Text(LocalizedStrings.Account.changePassword)
                    }
                    NavigationLink(destination: DeleteAccountScreen()) {
                        Text(LocalizedStrings.Account.deleteAccount)
                    }
                    Button(action: {
                        showingLogoutAlert = true
                    }) {
                        Text(LocalizedStrings.Account.logout)
                            .foregroundColor(.red)
                    }
                    .alert(isPresented: $showingLogoutAlert) {
                        Alert(
                            title: Text(LocalizedStrings.Account.logoutConfirmationTitle),
                            message: Text(LocalizedStrings.Account.logoutConfirmationMessage),
                            primaryButton: .destructive(Text(LocalizedStrings.Account.logoutConfirm)) {
                                TokenStorage.shared.clearTokens()
                                isLoggedIn = false
                                userStore.user = nil
                            },
                            secondaryButton: .cancel(Text(LocalizedStrings.Account.logoutCancel))
                        )
                    }
                }
            }
            .navigationTitle(LocalizedStrings.Account.accountTitle)
            .actionSheet(isPresented: $showingActionSheet) {
                var buttons: [ActionSheet.Button] = [
                    .default(Text(LocalizedStrings.Account.takePhoto)) {
                        self.sourceType = .camera
                        self.showingImagePicker = true
                    },
                    .default(Text(LocalizedStrings.Account.selectFromLibrary)) {
                        self.sourceType = .photoLibrary
                        self.showingImagePicker = true
                    }
                ]

                if userStore.user?.profileImage != nil {
                    buttons.append(.destructive(Text(LocalizedStrings.Account.removePhoto)) {
                        self.removeImage()
                    })
                }

                buttons.append(.cancel())

                return ActionSheet(title: Text(LocalizedStrings.Account.selectPhoto), message: nil, buttons: buttons)
            }
            .sheet(isPresented: $showingImagePicker) {
                ImagePicker(sourceType: self.sourceType) { image in
                    self.uploadImage(image)
                }
            }
        }
    }

    private func removeImage() {
        ApiService.shared.removeProfileImage { result in
            switch result {
            case .success:
                self.userStore.user?.profileImage = nil
                self.userStore.user?.isProfileImageSafe = true
            case .failure(let error):
                print("Error removing image: \(error)")
            }
        }
    }

    private func uploadImage(_ image: UIImage) {
        processImage(image) { [self] imageData in
            guard let imageData = imageData else { return }

            ApiService.shared.startUpload { result in
                switch result {
                case .success(let response):
                    guard let url = URL(string: response.signedUrl) else { return }
                    ApiService.shared.uploadImage(to: url, with: imageData) { result in
                        switch result {
                        case .success:
                            ApiService.shared.finalizeUpload(imageId: response.id) { result in
                                switch result {
                                case .success(let response):
                                    self.userStore.user?.profileImage = response.profileImage
                                    self.userStore.user?.isProfileImageSafe = response.isProfileImageSafe
                                case .failure(let error):
                                    print("Error finalizing upload: \(error)")
                                }
                            }
                        case .failure(let error):
                            print("Error uploading image: \(error)")
                        }
                    }
                case .failure(let error):
                    print("Error starting upload: \(error)")
                }
            }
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

    private func processImage(_ image: UIImage, completion: @escaping (Data?) -> Void) {
        let minResolution: CGFloat = 1000
        if image.size.width < minResolution || image.size.height < minResolution {
            print(LocalizedStrings.Account.imageResolutionTooLow)
            completion(nil)
            return
        }

        let maxResolution: CGFloat = 2500
        var processedImage = image
        if image.size.width > maxResolution || image.size.height > maxResolution {
            let scale = maxResolution / max(image.size.width, image.size.height)
            let newSize = CGSize(width: image.size.width * scale, height: image.size.height * scale)
            UIGraphicsBeginImageContext(newSize)
            image.draw(in: CGRect(origin: .zero, size: newSize))
            processedImage = UIGraphicsGetImageFromCurrentImageContext() ?? image
            UIGraphicsEndImageContext()
        }

        completion(processedImage.jpegData(compressionQuality: 0.8))
    }
}

struct ImagePicker: UIViewControllerRepresentable {
    var sourceType: UIImagePickerController.SourceType
    var completion: (UIImage) -> Void

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = sourceType
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        var parent: ImagePicker

        init(_ parent: ImagePicker) {
            self.parent = parent
        }

        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey : Any]) {
            if let image = info[.originalImage] as? UIImage {
                parent.completion(image)
            }
            picker.dismiss(animated: true)
        }
    }
}

struct AccountScreen_Previews: PreviewProvider {
    static var previews: some View {
        AccountScreen(isLoggedIn: .constant(true))
            .environmentObject(UserStore.shared)
    }
}
