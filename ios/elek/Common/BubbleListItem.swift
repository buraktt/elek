import Foundation

/// Protocol that describes the minimal surface needed by `BubbleListView`.
/// Conform both `Comment` and `Message` (and any future item types) to this.
protocol BubbleListItem {
    var id: String { get }
    var authorId: String { get }
    var profileImageUrl: String? { get }
    var displayName: String? { get }
    var textContent: String { get }
    var choiceId: String? { get }

    func getCreationDate() -> Date
}
