import PhotosUI
import SwiftUI

struct AccountScreen: View {
    @EnvironmentObject var userStore: UserStore
    @EnvironmentObject var navigationState: NavigationState
    @Binding var isLoggedIn: Bool
    @State private var showingSourceMenu = false
    @State private var showingCamera = false
    @State private var showingLibrary = false
    @State private var pendingChoice: PhotoSourceChoice?
    @State private var isUploading = false
    @State private var photoError: String?
    @State private var showingLogoutAlert = false

    var body: some View {
        NavigationView {
            VStack(spacing: 0) {
                ElekScreenHeader(title: LocalizedStrings.Common.account, accent: ElekColor.pink)

                ScrollView {
                    VStack(spacing: ElekSpacing.xl) {
                        if let user = userStore.user {
                            accountHeader(user)
                        }

                        menuGroup {
                            menuLink(
                                FollowingScreen(),
                                icon: "person.2.fill",
                                title: LocalizedStrings.Following.followingTitle,
                                tone: ElekColor.blue
                            )
                            rowDivider
                            menuLink(
                                FollowedQuestionsScreen(),
                                icon: "questionmark.bubble.fill",
                                title: LocalizedStrings.FollowedQuestions.title,
                                tone: ElekColor.lilac
                            )
                            if let userId = userStore.user?.id {
                                rowDivider
                                menuLink(
                                    BadgesScreen(userId: userId),
                                    icon: "rosette",
                                    title: LocalizedStrings.Profile.badgesTitle,
                                    tone: ElekColor.lemon
                                )
                            }
                        }

                        menuGroup {
                            menuLink(
                                CategorySelectionScreen(),
                                icon: "square.grid.2x2.fill",
                                title: LocalizedStrings.Common.categories,
                                tone: ElekColor.mint
                            )
                            rowDivider
                            menuLink(
                                CommunicationSettingsScreen(),
                                icon: "bubble.left.and.bubble.right.fill",
                                title: LocalizedStrings.Communication.screenTitle,
                                tone: ElekColor.blue
                            )
                            rowDivider
                            menuLink(
                                BlockedUsersScreen(),
                                icon: "hand.raised.fill",
                                title: LocalizedStrings.BlockedUsers.blockedUsersTitle,
                                tone: ElekColor.peach
                            )
                            rowDivider
                            menuLink(
                                DeleteAccountScreen(onLogout: {
                                    navigationState.popToRoot = true
                                }),
                                icon: "trash.fill",
                                title: LocalizedStrings.Account.deleteAccount,
                                tone: ElekColor.peach,
                                labelColor: ElekColor.error
                            )
                        }

                        Button(action: {
                            showingLogoutAlert = true
                        }) {
                            menuRowLabel(
                                icon: "rectangle.portrait.and.arrow.right",
                                title: LocalizedStrings.Common.logout,
                                tone: ElekColor.peach,
                                labelColor: ElekColor.error,
                                showsChevron: false
                            )
                        }
                        .buttonStyle(PlainButtonStyle())
                        .background(
                            RoundedRectangle(cornerRadius: ElekRadius.card)
                                .fill(ElekColor.surface)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: ElekRadius.card)
                                .stroke(ElekColor.hairline, lineWidth: 1)
                        )
                        .alert(isPresented: $showingLogoutAlert) {
                            Alert(
                                title: Text(LocalizedStrings.Account.logoutConfirmationTitle),
                                message: Text(LocalizedStrings.Account.logoutConfirmationMessage),
                                primaryButton: .destructive(Text(LocalizedStrings.Account.logoutConfirm)) {
                                    userStore.logout {
                                        isLoggedIn = false
                                    }
                                },
                                secondaryButton: .cancel(Text(LocalizedStrings.Account.logoutCancel))
                            )
                        }
                    }
                    .padding(.horizontal, ElekSpacing.lg)
                    .padding(.top, ElekSpacing.sm)
                    .padding(.bottom, ElekSpacing.xl)
                }
            }
            .elekCanvas()
            // Tab root: the oversized ElekScreenHeader is the only title.
            .navigationBarHidden(true)
            .sheet(isPresented: $showingSourceMenu, onDismiss: presentPendingSource) {
                PhotoSourceMenu(canRemove: userStore.user?.profileImage != nil) { choice in
                    pendingChoice = choice
                    showingSourceMenu = false
                }
                .presentationDetents([.height(menuHeight)])
                .presentationDragIndicator(.visible)
                .presentationCornerRadius(ElekRadius.sheet)
            }
            .sheet(isPresented: $showingLibrary) {
                LibraryPicker(
                    onPick: { image in
                        showingLibrary = false
                        uploadImage(image)
                    },
                    onCancel: { showingLibrary = false }
                )
                .ignoresSafeArea()
            }
            .fullScreenCover(isPresented: $showingCamera) {
                CameraPicker(
                    onPick: { image in
                        showingCamera = false
                        uploadImage(image)
                    },
                    onCancel: { showingCamera = false }
                )
                .ignoresSafeArea()
            }
            .alert(
                LocalizedStrings.Account.selectPhoto,
                isPresented: Binding(get: { photoError != nil }, set: {
                    if !$0 {
                        photoError = nil
                    }
                })
            ) {
                Button(LocalizedStrings.Account.ok, role: .cancel) {}
            } message: {
                Text(photoError ?? "")
            }
        }
    }

    /// Height of the photo menu sheet: title, up to three rows and the safe area.
    private var menuHeight: CGFloat {
        userStore.user?.profileImage != nil ? 300 : 236
    }

    /// Runs after the menu sheet is gone: iOS cannot present the picker while the menu is still dismissing.
    private func presentPendingSource() {
        guard let choice = pendingChoice else { return }
        pendingChoice = nil
        switch choice {
        case .camera:
            if UIImagePickerController.isSourceTypeAvailable(.camera) {
                showingCamera = true
            } else {
                photoError = LocalizedStrings.Account.cameraUnavailable
            }
        case .library:
            showingLibrary = true
        case .remove:
            removeImage()
        }
    }

    /// The signed-in person on a pink mist card: ringed avatar with an edit button, name and age.
    private func accountHeader(_ user: User) -> some View {
        PastelCard(tone: ElekColor.pinkMist) {
            VStack(spacing: ElekSpacing.sm) {
                ZStack(alignment: .bottomTrailing) {
                    NavigationLink(destination: ProfileView(userId: user.id)) {
                        ProfileImageView(imageUrl: user.profileImage, size: 96, ring: true)
                            .overlay {
                                if isUploading {
                                    Circle().fill(Color.white.opacity(0.7))
                                    ProgressView()
                                        .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
                                }
                            }
                    }
                    .buttonStyle(PlainButtonStyle())

                    Button(action: {
                        showingSourceMenu = true
                    }) {
                        Image(systemName: "pencil")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(ElekColor.pinkDeep)
                            .frame(width: 34, height: 34)
                            .background(Circle().fill(ElekColor.surface))
                            .overlay(Circle().stroke(ElekColor.hairline, lineWidth: 1))
                    }
                    .buttonStyle(PlainButtonStyle())
                    .disabled(isUploading)
                }
                Text(user.name)
                    .font(.elekTitle)
                    .foregroundColor(ElekColor.ink)
                    .multilineTextAlignment(.center)
                if let birthday = user.birthday, let age = calculateAge(from: birthday) {
                    Text(String(format: LocalizedStrings.Account.age, age))
                        .font(.elekBody)
                        .foregroundColor(ElekColor.inkSoft)
                }
            }
            .frame(maxWidth: .infinity)
        }
    }

    /// One setting of the account list as a tappable card row.
    private func menuLink<Destination: View>(
        _ destination: Destination,
        icon: String,
        title: String,
        tone: Color,
        labelColor: Color = ElekColor.ink
    ) -> some View {
        NavigationLink(destination: destination) {
            menuRowLabel(icon: icon, title: title, tone: tone, labelColor: labelColor, showsChevron: true)
        }
        .buttonStyle(PlainButtonStyle())
    }

    /// A group of setting rows on one white rounded card, separated by hairline dividers.
    private func menuGroup<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        VStack(spacing: 0) { content() }
            .background(RoundedRectangle(cornerRadius: ElekRadius.card).fill(ElekColor.surface))
            .clipShape(RoundedRectangle(cornerRadius: ElekRadius.card))
            .overlay(
                RoundedRectangle(cornerRadius: ElekRadius.card)
                    .stroke(ElekColor.hairline, lineWidth: 1)
            )
    }

    /// Hairline between two rows, inset to the label.
    private var rowDivider: some View {
        Rectangle()
            .fill(ElekColor.hairline)
            .frame(height: 1)
            .padding(.leading, 68)
    }

    /// Pastel icon badge, ink label and a faint chevron on a full-bleed row.
    private func menuRowLabel(
        icon: String,
        title: String,
        tone: Color,
        labelColor: Color,
        showsChevron: Bool
    ) -> some View {
        HStack(spacing: ElekSpacing.lg) {
            PastelIconBadge(systemImage: icon, tone: tone)
            Text(title)
                .font(.elekRowTitle)
                .foregroundColor(labelColor)
                .multilineTextAlignment(.leading)
            Spacer(minLength: ElekSpacing.sm)
            if showsChevron {
                Image(systemName: "chevron.right")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(ElekColor.inkFaint)
            }
        }
        .padding(.horizontal, ElekSpacing.lg)
        .padding(.vertical, ElekSpacing.md)
        .contentShape(Rectangle())
    }

    private func removeImage() {
        ApiService.shared.removeProfileImage { result in
            switch result {
            case .success:
                self.userStore.user?.profileImage = nil
                self.userStore.user?.isProfileImageSafe = true
            case let .failure(error):
                print("Error removing image: \(error)")
                self.photoError = LocalizedStrings.Account.uploadFailed
            }
        }
    }

    private func uploadImage(_ image: UIImage) {
        isUploading = true
        ProfileImageUploader.upload(image) { result in
            switch result {
            case let .success(response):
                self.userStore.user?.profileImage = response.profileImage
                self.userStore.user?.isProfileImageSafe = response.isProfileImageSafe
                self.isUploading = false
            case .failure(.tooSmall):
                self.isUploading = false
                self.photoError = LocalizedStrings.Account.imageResolutionTooLow
            case let .failure(.failed(step, reason)):
                failUpload(step, reason)
            }
        }
    }

    /// Logs the cause and tells the person instead of failing silently.
    private func failUpload(_ step: String, _ reason: String) {
        print("Profile photo upload failed at \(step): \(reason)")
        isUploading = false
        photoError = "\(LocalizedStrings.Account.uploadFailed)\n(\(step): \(reason))"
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

    func processImage(_ image: UIImage, completion: @escaping (Data?) -> Void) {
        ProfileImageUploader.processImage(image, completion: completion)
    }
}

/// What the person chose in the photo menu.
enum PhotoSourceChoice {
    case camera
    case library
    case remove
}

/// Bottom sheet with the profile photo actions: large rows instead of the system action sheet.
struct PhotoSourceMenu: View {
    let canRemove: Bool
    let onSelect: (PhotoSourceChoice) -> Void

    var body: some View {
        VStack(spacing: ElekSpacing.md) {
            Text(LocalizedStrings.Account.selectPhoto)
                .font(.system(size: 22, weight: .bold))
                .foregroundColor(ElekColor.ink)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, ElekSpacing.lg)

            VStack(spacing: 0) {
                row(icon: "camera.fill", title: LocalizedStrings.Account.takePhoto, tone: ElekColor.pinkSoft, choice: .camera)
                divider
                row(icon: "photo.on.rectangle", title: LocalizedStrings.Account.selectFromLibrary, tone: ElekColor.blueSoft, choice: .library)
                if canRemove {
                    divider
                    row(
                        icon: "trash.fill",
                        title: LocalizedStrings.Account.removePhoto,
                        tone: ElekColor.pinkMist,
                        labelColor: ElekColor.error,
                        choice: .remove
                    )
                }
            }
            .background(RoundedRectangle(cornerRadius: ElekRadius.card).fill(ElekColor.surface))
            .overlay(RoundedRectangle(cornerRadius: ElekRadius.card).stroke(ElekColor.hairline, lineWidth: 1))

            Spacer(minLength: 0)
        }
        .padding(.horizontal, ElekSpacing.lg)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(ElekColor.canvas.ignoresSafeArea())
    }

    private var divider: some View {
        Rectangle()
            .fill(ElekColor.hairline)
            .frame(height: 1)
            .padding(.leading, 68)
    }

    private func row(
        icon: String,
        title: String,
        tone: Color,
        labelColor: Color = ElekColor.ink,
        choice: PhotoSourceChoice
    ) -> some View {
        Button {
            onSelect(choice)
        } label: {
            HStack(spacing: ElekSpacing.lg) {
                PastelIconBadge(systemImage: icon, tone: tone)
                Text(title)
                    .font(.elekRowTitle)
                    .foregroundColor(labelColor)
                Spacer(minLength: ElekSpacing.sm)
            }
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.vertical, ElekSpacing.md)
            .contentShape(Rectangle())
        }
        .buttonStyle(PlainButtonStyle())
    }
}

/// Photo library picker (PHPicker): needs no library permission and reports cancel.
struct LibraryPicker: UIViewControllerRepresentable {
    var onPick: (UIImage) -> Void
    var onCancel: () -> Void

    func makeUIViewController(context: Context) -> PHPickerViewController {
        var configuration = PHPickerConfiguration(photoLibrary: .shared())
        configuration.filter = .images
        configuration.selectionLimit = 1
        configuration.preferredAssetRepresentationMode = .current
        let picker = PHPickerViewController(configuration: configuration)
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_: PHPickerViewController, context _: Context) {}

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    class Coordinator: NSObject, PHPickerViewControllerDelegate {
        let parent: LibraryPicker

        init(_ parent: LibraryPicker) {
            self.parent = parent
        }

        func picker(_: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
            guard let provider = results.first?.itemProvider, provider.canLoadObject(ofClass: UIImage.self) else {
                parent.onCancel()
                return
            }
            provider.loadObject(ofClass: UIImage.self) { object, _ in
                DispatchQueue.main.async {
                    if let image = object as? UIImage {
                        self.parent.onPick(image)
                    } else {
                        self.parent.onCancel()
                    }
                }
            }
        }
    }
}

/// Full-screen camera that opens on the front camera.
struct CameraPicker: UIViewControllerRepresentable {
    var onPick: (UIImage) -> Void
    var onCancel: () -> Void

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.modalPresentationStyle = .fullScreen
        if UIImagePickerController.isCameraDeviceAvailable(.front) {
            picker.cameraDevice = .front
        }
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_: UIImagePickerController, context _: Context) {}

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraPicker

        init(_ parent: CameraPicker) {
            self.parent = parent
        }

        func imagePickerController(_: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            if let image = info[.originalImage] as? UIImage {
                parent.onPick(image)
            } else {
                parent.onCancel()
            }
        }

        func imagePickerControllerDidCancel(_: UIImagePickerController) {
            parent.onCancel()
        }
    }
}

struct AccountScreen_Previews: PreviewProvider {
    static var previews: some View {
        AccountScreen(isLoggedIn: .constant(true))
            .environmentObject(UserStore.shared)
    }
}

/// The profile photo upload: resize, presigned PUT, finalize. Used by the account screen.
enum ProfileImageUploader {
    enum UploadError: Error {
        /// The picture is below the minimum resolution.
        case tooSmall
        /// A request failed; `step` names it for the message.
        case failed(step: String, reason: String)
    }

    /// Nil when the picture is too small; larger pictures are scaled down and encoded as JPEG.
    static func processImage(_ image: UIImage, completion: @escaping (Data?) -> Void) {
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
            let format = UIGraphicsImageRendererFormat.default()
            format.scale = 1
            format.opaque = true
            processedImage = UIGraphicsImageRenderer(size: newSize, format: format).image { _ in
                image.draw(in: CGRect(origin: .zero, size: newSize))
            }
        }

        completion(processedImage.jpegData(compressionQuality: 0.8))
    }

    static func upload(_ image: UIImage, completion: @escaping (Result<UpdateProfileImageResponse, UploadError>) -> Void) {
        processImage(image) { imageData in
            guard let imageData = imageData else {
                completion(.failure(.tooSmall))
                return
            }

            ApiService.shared.startUpload { result in
                switch result {
                case let .success(response):
                    guard let url = URL(string: response.signedUrl) else {
                        completion(.failure(.failed(step: "başlatma", reason: "invalid upload URL")))
                        return
                    }
                    ApiService.shared.uploadImage(to: url, with: imageData) { result in
                        switch result {
                        case .success:
                            ApiService.shared.finalizeUpload(imageId: response.id) { result in
                                switch result {
                                case let .success(finalized):
                                    completion(.success(finalized))
                                case let .failure(error):
                                    completion(.failure(.failed(step: "bitirme", reason: error.localizedDescription)))
                                }
                            }
                        case let .failure(error):
                            completion(.failure(.failed(step: "yükleme", reason: error.localizedDescription)))
                        }
                    }
                case let .failure(error):
                    completion(.failure(.failed(step: "başlatma", reason: error.localizedDescription)))
                }
            }
        }
    }
}
