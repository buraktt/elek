import Foundation

struct LocalizedStrings {
    struct Login {
        static let welcome = "elek"
        static let emailPlaceholder = "e-posta"
        static let loginRegisterButton = "gir / katıl"
        static let emptyEmailError = "e-posta boş olamaz."
        static let invalidResponseError = "sunucudan beklenmeyen bır yanıt geldi."
        static let unknownError = "bilinmeyen yanlışlık oluştu."
    }

    struct Home {
        static let homeTab = "akış"
        static let accountTab = "ben"
        static let chatTab = "söyleşiler"
        static let questionTab = "soru"
        static let logoutButton = "çıkış"
        static let welcomeUser = "hoşgeldin, %@"
        static let loggedIn = "oturum açıldı"
    }

    struct Account {
        static let accountTitle = "ben"
        static let age = "Age: %d"
        static let categories = "soru kümeleri"
        static let changePassword = "parolayı değiştir"
        static let deleteAccount = "üyeliği sonlandır"
        static let logout = "çıkış"
        static let logoutConfirmationTitle = "emin misin?"
        static let logoutConfirmationMessage = "oturumun sonlanacak."
        static let logoutConfirm = "çık"
        static let logoutCancel = "vazgeç"
        static let selectPhoto = "fotoğraf seç"
        static let takePhoto = "fotoğraf çek"
        static let selectFromLibrary = "arşivden seç"
        static let removePhoto = "bunu sil"
        static let imageResolutionTooLow = "çok küçük bir fotoğraf seçtin."
    }

    struct CategorySelection {
        static let categoriesTitle = "soru kümeleri"
        static let submit = "aynen"
        static let submitting = "cabaliyor"
    }

    struct ChangePassword {
        static let changePasswordScreenTitle = "Change Password Screen"
    }

    struct DeleteAccount {
        static let deleteAccountScreenTitle = "Delete Account Screen"
        static let deleteWarning = "This action cannot be undone. All your data will be deleted."
        static let deleteButton = "Delete Account"
        static let confirmTitle = "Confirm Deletion"
        static let confirmMessage = "Are you sure you want to delete your account? This action is irreversible."
        static let confirmDelete = "Delete"
    }

    struct RegistrationDetail {
        static let completeRegistration = "kayıt"
        static let nameLabel = "kullanıcı adı"
        static let birthdayLabel = "doğum tarihi"
        static let submit = "aynen"
        static let submitting = "cabaliyor"
    }

    struct MyQuestions {
        static let myVotedQuestionsTitle = "yanıtlarım"
    }

    struct Question {
        static let votes = "%d oy"
        static let answer = "yanıt"
    }

    struct Comments {
        static let commentsTitle = "yorum"
        static let send = "gönder"
        static let enterComment = "yorum yaz"
    }

    struct Vote {
        static let skip = "ötele"
        static let submit = "aynen"
        static let noQuestionAvailable = "soru kalmadı."
    }

    struct Chat {
        static let unknownUser = "yokoğluyok"
        static let chatsTitle = "söyleşiler"
    }

    struct ChatDetail {
        static let noMessagesYet = "No messages yet"
        static let enterMessage = "Enter message"
        static let send = "Send"
        static let chatTitle = "söyleş"
    }

    struct Profile {
        static let follow = "takip et"
        static let unfollow = "bırak"
    }

    struct Feed {
        static let votedOn = "yanıt"
        static let startedFollowingQuestion = "dikiz"
        static let startedFollowingUser = "dikiz"
        static let earnedNewBadge = "fiş"
        static let commentedOn = "yorum"
    }

    struct BlockedUsers {
        static let blockedUsersTitle = "engellenenler"
        static let block = "engelle"
        static let unblock = "kaldır"
    }

    struct Following {
        static let followingTitle = "takip"
        static let unfollow = "bırak"
    }

    struct FollowedQuestions {
        static let title = "takipteki sorular"
    }
}
