import SwiftUI
import UIKit

/// A pastel comment/message bubble (Android `MessageBubble`): the current user writes on
/// pink, everyone else on blue, and both fills carry ink text.
struct MessageBubble: View {
    let username: String?
    // Instead of a plain string, accept an optional highlight view so callers
    // can provide custom UI. If nil, no highlight is rendered.
    var highlightView: AnyView? = nil
    let text: String
    let isCurrentUser: Bool
    var font: Font = .caption
    var time: String? = nil
    var showTail: Bool = true
    var showHighlight: Bool = true
    var currentUserColor: Color = ElekColor.pink
    var otherUserColor: Color = ElekColor.blue
    var currentUserHighlight: Color = ElekColor.pinkDeep
    var otherUserHighlight: Color = ElekColor.blueDeep

    var body: some View {
        let maxWidth = min(280, UIScreen.main.bounds.width * 0.7)
        let fill = isCurrentUser ? currentUserColor : otherUserColor

        VStack(alignment: .leading, spacing: ElekSpacing.xs) {
            if let username = username {
                Text(username)
                    .font(.caption2)
                    .bold()
                    .foregroundColor(ElekColor.inkSoft)
                    .lineLimit(1)
            }
            // Render the provided highlight view if present and enabled by
            // showHighlight. The caller is responsible for styling the view.
            if showHighlight, let highlightView = highlightView {
                highlightView
            }
            HStack(alignment: .bottom, spacing: ElekSpacing.sm) {
                Text(text)
                    .font(font)
                    .foregroundColor(ElekColor.ink)
                    .multilineTextAlignment(.leading)
                if let time = time {
                    Text(time)
                        .font(.caption2)
                        .foregroundColor(ElekColor.inkSoft)
                }
            }
        }
        .padding(ElekSpacing.md)
        .background(
            RoundedRectangle(cornerRadius: ElekRadius.card)
                .fill(fill)
                .overlay(
                    RoundedRectangle(cornerRadius: ElekRadius.card)
                        .stroke(ElekColor.hairline, lineWidth: 1)
                )
        )
        .overlay(alignment: isCurrentUser ? .bottomTrailing : .bottomLeading) {
            if showTail {
                Circle()
                    .fill(fill)
                    .frame(width: 6, height: 6)
                    .overlay(
                        Circle()
                            .stroke(ElekColor.hairline, lineWidth: 1)
                    )
                    .offset(x: isCurrentUser ? 10 : -10, y: -26)
                    .shadow(color: fill.elekShadow.opacity(0.3), radius: 2, x: 0, y: 1)
            }
        }
        .frame(maxWidth: maxWidth, alignment: isCurrentUser ? .trailing : .leading)
    }
}
