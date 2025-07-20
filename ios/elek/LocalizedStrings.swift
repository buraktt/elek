import Foundation

struct LocalizedStrings {
    struct Login {
        static let welcome = "Welcome to Elek"
        static let emailPlaceholder = "Email"
        static let loginRegisterButton = "Login / Register"
        static let emptyEmailError = "Email cannot be empty."
        static let invalidResponseError = "Invalid response from server."
        static let unknownError = "An unknown error occurred."
    }

    struct Home {
        static let homeTab = "Home"
        static let accountTab = "Account"
        static let chatTab = "Chat"
        static let myQuestionsTab = "My Questions"
        static let logoutButton = "Logout"
        static let welcomeUser = "Welcome, %@"
        static let loggedIn = "you're logged in"
    }

    struct Account {
        static let accountTitle = "Account"
        static let age = "Age: %d"
        static let categories = "Categories"
        static let changePassword = "Change Password"
        static let deleteAccount = "Delete Account"
        static let logout = "Logout"
        static let selectPhoto = "Select Photo"
        static let takePhoto = "Take Photo"
        static let selectFromLibrary = "Select from Library"
        static let removePhoto = "Remove Photo"
        static let imageResolutionTooLow = "Image resolution is too low"
    }

    struct CategorySelection {
        static let categoriesTitle = "Categories"
    }

    struct ChangePassword {
        static let changePasswordScreenTitle = "Change Password Screen"
    }

    struct DeleteAccount {
        static let deleteAccountScreenTitle = "Delete Account Screen"
    }

    struct RegistrationDetail {
        static let completeRegistration = "Complete your registration"
        static let namePlaceholder = "Name"
        static let birthday = "Birthday"
        static let orientation = "Orientation"
        static let submit = "Submit"
    }

    struct MyQuestions {
        static let myVotedQuestionsTitle = "My Voted Questions"
    }

    struct Question {
        static let votes = "%d votes"
        static let answer = "Answer"
    }

    struct Comments {
        static let commentsTitle = "Comments"
        static let send = "Send"
    }

    struct Answer {
        static let skip = "Skip"
        static let submit = "Submit"
        static let noQuestionAvailable = "No question available."
    }

    struct Chat {
        static let unknownUser = "Unknown User"
        static let chatsTitle = "Chats"
    }

    struct ChatDetail {
        static let noMessagesYet = "No messages yet"
        static let enterMessage = "Enter message"
        static let send = "Send"
        static let chatTitle = "Chat"
    }
}
