import Foundation

enum LocalizedStrings {
    enum Login {
        static let welcome = "elek"
        static let googleSignIn = "Google ile giriş yap"
        static let termsPrefix = "Giriş yaparak "
        static let termsLink = "kullanım koşullarını"
        static let termsSuffix = " kabul etmiş olursunuz."
    }

    enum Terms {
        static let title = "kullanım koşulları"
        static let close = "kapat"
        static let sections: [(title: String, body: String)] = [
            ("Kabul", "elek uygulamasını kullanarak bu kullanım koşullarını kabul etmiş olursunuz. Koşulları kabul etmiyorsanız uygulamayı kullanmayın."),
            ("Hesap", "Hesabınızın güvenliğinden siz sorumlusunuz. Apple veya Google ile giriş yapmanız hesabınızın bu sağlayıcılar üzerinden doğrulanmasını sağlar."),
            ("İçerik", "Paylaştığınız içeriklerden siz sorumlusunuz. Hakaret, nefret söylemi veya yasa dışı içerik paylaşılamaz; bu tür içerikler kaldırılabilir."),
            ("Hesabın sonlandırılması", "Hesabınızı dilediğiniz zaman uygulama içinden silebilirsiniz. Koşulları ihlal eden hesaplar askıya alınabilir veya kapatılabilir."),
            ("Değişiklikler", "Bu koşullar zaman zaman güncellenebilir. Güncel koşullar bu ekranda yayınlanır."),
        ]
    }

    enum Home {
        static let homeTab = "olaylar"
        static let chatTab = "fiskos"
        static let questionTab = "soru"
        static let welcomeUser = "hoşgeldin, %@"
        static let loggedIn = "oturum açıldı"
    }

    enum Account {
        static let age = "Age: %d"
        static let deleteAccount = "üyeliği sonlandır"
        static let logoutConfirmationTitle = "emin misin?"
        static let logoutConfirmationMessage = "oturumun sonlanacak."
        static let logoutConfirm = "çık"
        static let logoutCancel = "vazgeç"
        static let selectPhoto = "fotoğraf seç"
        static let takePhoto = "fotoğraf çek"
        static let selectFromLibrary = "arşivden seç"
        static let removePhoto = "bunu sil"
        static let imageResolutionTooLow = "çok küçük bir fotoğraf seçtin."
        static let uploadFailed = "fotoğraf yüklenemedi. lütfen tekrar dene."
        static let cameraUnavailable = "kamera kullanılamıyor."
        static let ok = "tamam"
    }

    struct CategorySelection {}

    enum DeleteAccount {
        static let deleteAccountScreenTitle = "Delete Account Screen"
        static let deleteWarning = "This action cannot be undone. All your data will be deleted."
        static let deleteButton = "Delete Account"
        static let confirmTitle = "Confirm Deletion"
        static let confirmMessage = "Are you sure you want to delete your account? This action is irreversible."
        static let confirmDelete = "Delete"
    }

    enum ProfileSetup {
        static let title = "profil"
        static let subtitle = "fotoğrafını ekle, adını istersen değiştir."
    }

    enum RegistrationDetail {
        static let completeRegistration = "kayıt"
        static let nameLabel = "kullanıcı adı"
        static let birthdayLabel = "doğum tarihi"
    }

    enum MyQuestions {
        static let myVotedQuestionsTitle = "yanıtlarım"
    }

    enum Question {
        static let votes = "%d oy"
        static let votersTitle = "Voters"
        static let showAllChoices = "burun kıvırılmış seçenekler"
        static let mis = "mis"
        static let pis = "pis"
        static let notVotedMessage = "bu soruyu yanitlamadin"
        static let answerButton = "yanitla"
        static let noAnsweredQuestion = "henüz bir soru yanıtlamadın."
    }

    enum Comments {
        static let send = "gönder"
        static let enterComment = "yorum yaz"
    }

    enum Vote {
        static let skip = "ötele"
        static let noQuestionAvailable = "soru kalmadı."
    }

    enum Chat {
        static let unknownUser = "hayalet"
        static let chatsTitle = "fiskos"
    }

    enum ChatDetail {
        static let noMessagesYet = "Henüz mesaj yok"
        static let enterMessage = "mesaj yaz"
        static let send = "yolla"
        static let chatTitle = "fiskos et"
        static let you = "Sen"
        static let user = "Kullanıcı"
        static let close = "kapat"
    }

    enum Profile {
        static let title = "Profile"
        static let badgesTitle = "Badges"
        static let follow = "takip et"
        static let viewBadges = "rozetleri gör"
        static let openChat = "sohbeti aç"
        static let sendMessage = "mesaj gönder"
    }

    enum Feed {
        static let earnedNewBadge = "fiş"
        static let feedTitle = "olaylar"
    }

    enum Warnings {
        static let noFeedItems = "henüz bir hareket yok"
        static let noLastQuestion = "hiç soru yanıtlamadın"
    }

    enum BlockedUsers {
        static let blockedUsersTitle = "engellenenler"
        static let block = "engelle"
        static let unblock = "kaldır"
    }

    enum Following {
        static let followingTitle = "takip"
    }

    enum FollowedQuestions {
        static let title = "takipteki sorular"
    }

    enum Common {
        static let submit = "peki"
        static let submitting = "çabalıyor"
        static let account = "ben"
        static let logout = "çıkış"
        static let categories = "soru kategorileri"
        static let comment = "yorum"
        static let answer = "yanıt"
        static let unfollow = "bırak"
        static let stalk = "dikiz"
        static let noItemsYet = "buralar şu anda dutluk"
        static let people = "onlar"
        static let retry = "yeniden dene"
        static let vote = "oyla"
    }

    enum ApiDown {
        static let message = "sunucuya ulaşılamadı."
    }

    enum Communication {
        static let screenTitle = "iletisim tercihleri"
        static let chatThresholdHeader = "kafa denkligi eşiği"
        static let notificationsHeader = "bildirimler"
        static let notifyOnPublish = "sorum onaylanınca bildir"
        static let notifyOnFollow = "takip edildiğimde bildir"
        static let notifyOnReply = "cevap geldiğinde bildir"
        static let notificationsPermissionDeniedMessage = "bildirim izni reddedildi. Ayarlardan bildirimlere izin vererek etkinleştirebilirsin."
        static let save = "kaydet"
    }
}
