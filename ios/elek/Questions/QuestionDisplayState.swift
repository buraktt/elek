import SwiftUI

/// Singleton that persists the currently displayed question across view recreation
/// and navigation. This ensures that when returning from nested screens (like Comments),
/// the QuestionScreen shows the previously selected question rather than the last question.
class QuestionDisplayState: ObservableObject {
    static let shared = QuestionDisplayState()
    
    @Published var displayedQuestionId: String?
    @Published var displayedQuestion: Question?
    
    private init() {}
    
    /// Updates the displayed question state
    func setDisplayedQuestion(id: String?, question: Question?) {
        self.displayedQuestionId = id
        self.displayedQuestion = question
    }
    
    /// Clears the displayed question state
    func clearDisplayedQuestion() {
        self.displayedQuestionId = nil
        self.displayedQuestion = nil
    }
}
