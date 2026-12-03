import SwiftUI

struct AccountScreen: View {
    @EnvironmentObject var userStore: UserStore
    @EnvironmentObject var navigationState: NavigationState
    @Binding var isLoggedIn: Bool
    @State private var showingImagePicker = false
    @State private var sourceType: UIImagePickerController.SourceType = .photoLibrary
    @State private var showingActionSheet = false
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
                                    title: "Badges",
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
                                ChangePasswordScreen(),
                                icon: "lock.fill",
                                title: LocalizedStrings.Account.changePassword,
                                tone: ElekColor.lilac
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
            .actionSheet(isPresented: $showingActionSheet) {
                var buttons: [ActionSheet.Button] = [
                    .default(Text(LocalizedStrings.Account.takePhoto)) {
                        self.sourceType = .camera
                        self.showingImagePicker = true
                    },
                    .default(Text(LocalizedStrings.Account.selectFromLibrary)) {
                        self.sourceType = .photoLibrary
                        self.showingImagePicker = true
                    },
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

    /// The signed-in person on a pink mist card: ringed avatar with an edit button, name and age.
    private func accountHeader(_ user: User) -> some View {
        PastelCard(tone: ElekColor.pinkMist) {
            VStack(spacing: ElekSpacing.sm) {
                ZStack(alignment: .bottomTrailing) {
                    NavigationLink(destination: ProfileView(userId: user.id)) {
                        ProfileImageView(imageUrl: user.profileImage, size: 96, ring: true)
                    }
                    .buttonStyle(PlainButtonStyle())

                    Button(action: {
                        showingActionSheet = true
                    }) {
                        Image(systemName: "pencil")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(ElekColor.pinkDeep)
                            .frame(width: 34, height: 34)
                            .background(Circle().fill(ElekColor.surface))
                            .overlay(Circle().stroke(ElekColor.hairline, lineWidth: 1))
                    }
                    .buttonStyle(PlainButtonStyle())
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
            }
        }
    }

    private func uploadImage(_ image: UIImage) {
        processImage(image) { [self] imageData in
            guard let imageData = imageData else { return }

            ApiService.shared.startUpload { result in
                switch result {
                case let .success(response):
                    guard let url = URL(string: response.signedUrl) else { return }
                    ApiService.shared.uploadImage(to: url, with: imageData) { result in
                        switch result {
                        case .success:
                            ApiService.shared.finalizeUpload(imageId: response.id) { result in
                                switch result {
                                case let .success(response):
                                    self.userStore.user?.profileImage = response.profileImage
                                    self.userStore.user?.isProfileImageSafe = response.isProfileImageSafe
                                case let .failure(error):
                                    print("Error finalizing upload: \(error)")
                                }
                            }
                        case let .failure(error):
                            print("Error uploading image: \(error)")
                        }
                    }
                case let .failure(error):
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

    func updateUIViewController(_: UIImagePickerController, context _: Context) {}

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        var parent: ImagePicker

        init(_ parent: ImagePicker) {
            self.parent = parent
        }

        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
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
