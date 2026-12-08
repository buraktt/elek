import SwiftUI

/// Shown once after the first login (server state `profile`): the person can
/// add a profile photo and change the name, which is prefilled from Google or Apple.
struct ProfileSetupScreen: View {
    @EnvironmentObject var userStore: UserStore
    @State private var name = ""
    @State private var didPrefill = false
    @State private var errorMessage: String?
    @State private var isSaving = false
    @State private var isUploading = false
    @State private var showingSourceMenu = false
    @State private var showingCamera = false
    @State private var showingLibrary = false
    @State private var pendingChoice: PhotoSourceChoice?

    /// The same limit the API enforces on `POST /user/completeProfile`.
    private static let maxNameLength = 60

    private var trimmedName: String {
        name.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private var isFormValid: Bool {
        !trimmedName.isEmpty && trimmedName.count <= Self.maxNameLength
    }

    var body: some View {
        ScrollView {
            ElekScreenHeader(
                title: LocalizedStrings.ProfileSetup.title,
                subtitle: LocalizedStrings.ProfileSetup.subtitle,
                accent: ElekColor.pink
            )

            VStack(spacing: ElekSpacing.lg) {
                avatar

                PastelCard(tone: ElekColor.surface) {
                    Text(LocalizedStrings.RegistrationDetail.nameLabel)
                        .font(.elekCaption)
                        .foregroundColor(ElekColor.inkSoft)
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
                        .disableAutocorrection(true)
                }

                if let errorMessage = errorMessage {
                    Text(errorMessage)
                        .font(.elekBodySmall)
                        .foregroundColor(ElekColor.error)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }

                RaisedButton(
                    title: isSaving ? LocalizedStrings.Common.submitting : LocalizedStrings.Common.submit,
                    backgroundColor: ElekColor.pink
                ) {
                    submit()
                }
                .disabled(!isFormValid || isSaving || isUploading)
                .opacity(isFormValid && !isSaving && !isUploading ? 1 : 0.6)
            }
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.bottom, ElekSpacing.xl)
        }
        .elekCanvas()
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            // Prefill once; later appearances (after a picker closes) must not overwrite edits.
            if !didPrefill {
                name = userStore.user?.name ?? ""
                didPrefill = true
            }
        }
        .sheet(isPresented: $showingSourceMenu, onDismiss: presentPendingSource) {
            PhotoSourceMenu(canRemove: userStore.user?.profileImage != nil) { choice in
                pendingChoice = choice
                showingSourceMenu = false
            }
            .presentationDetents([.height(userStore.user?.profileImage != nil ? 300 : 236)])
            .presentationDragIndicator(.visible)
            .presentationCornerRadius(ElekRadius.sheet)
        }
        .sheet(isPresented: $showingLibrary) {
            LibraryPicker(
                onPick: { image in
                    showingLibrary = false
                    upload(image)
                },
                onCancel: { showingLibrary = false }
            )
            .ignoresSafeArea()
        }
        .fullScreenCover(isPresented: $showingCamera) {
            CameraPicker(
                onPick: { image in
                    showingCamera = false
                    upload(image)
                },
                onCancel: { showingCamera = false }
            )
            .ignoresSafeArea()
        }
    }

    /// Ringed avatar; tapping it opens the photo menu.
    private var avatar: some View {
        Button {
            showingSourceMenu = true
        } label: {
            ZStack(alignment: .bottomTrailing) {
                ProfileImageView(imageUrl: userStore.user?.profileImage, size: 128, ring: true)
                    .overlay {
                        if isUploading {
                            Circle().fill(Color.white.opacity(0.7))
                            ProgressView()
                                .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
                        }
                    }

                Image(systemName: "camera.fill")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundColor(.white)
                    .frame(width: 36, height: 36)
                    .background(Circle().fill(ElekColor.pinkDeep))
            }
        }
        .buttonStyle(PlainButtonStyle())
        .disabled(isUploading)
        .padding(.top, ElekSpacing.sm)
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
                errorMessage = LocalizedStrings.Account.cameraUnavailable
            }
        case .library:
            showingLibrary = true
        case .remove:
            ApiService.shared.removeProfileImage { result in
                switch result {
                case .success:
                    userStore.user?.profileImage = nil
                    userStore.user?.isProfileImageSafe = true
                case .failure:
                    errorMessage = LocalizedStrings.Account.uploadFailed
                }
            }
        }
    }

    private func upload(_ image: UIImage) {
        errorMessage = nil
        isUploading = true
        ProfileImageUploader.upload(image) { result in
            isUploading = false
            switch result {
            case let .success(response):
                userStore.user?.profileImage = response.profileImage
                userStore.user?.isProfileImageSafe = response.isProfileImageSafe
            case .failure(.tooSmall):
                errorMessage = LocalizedStrings.Account.imageResolutionTooLow
            case let .failure(.failed(step, reason)):
                errorMessage = "\(LocalizedStrings.Account.uploadFailed)\n(\(step): \(reason))"
            }
        }
    }

    private func submit() {
        guard isFormValid else { return }
        errorMessage = nil
        isSaving = true
        ApiService.shared.completeProfile(name: trimmedName) { result in
            isSaving = false
            switch result {
            case let .success(user):
                // The server cleared the state, so ContentView routes on to the home screen.
                userStore.user = user
            case let .failure(error):
                errorMessage = error.localizedDescription
            }
        }
    }
}

/// The profile photo upload: resize, presigned PUT, finalize. Shared by the account screen and the profile step.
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

struct ProfileSetupScreen_Previews: PreviewProvider {
    static var previews: some View {
        ProfileSetupScreen()
            .environmentObject(UserStore())
    }
}
