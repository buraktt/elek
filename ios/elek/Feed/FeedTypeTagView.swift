import SwiftUI

/// Small pastel pill naming the type of a feed row (Android `FeedTypeTag`).
/// `backgroundColor` is the pastel tone of the pill; the label always stays ink.
struct FeedTypeTagView: View {
    let text: String
    let icon: String?
    let backgroundColor: Color

    var body: some View {
        PastelPill(text: text, tone: backgroundColor, systemImage: icon ?? "star.fill")
    }
}
