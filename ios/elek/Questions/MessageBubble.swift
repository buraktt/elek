import SwiftUI
import UIKit

struct MessageBubble: View {
    let username: String?
    let highlight: String?
    let text: String
    let isCurrentUser: Bool
    var font: Font = .caption
    var time: String? = nil
    var showTail: Bool = true
    var showHighlight: Bool = true
    var currentUserColor: Color = .green
    var otherUserColor: Color = .blue
    var currentUserHighlight: Color = Color(red: 0.4, green: 0.8, blue: 0.4) // Darker green
    var otherUserHighlight: Color = Color(red: 0.4, green: 0.4, blue: 0.8) // Darker blue
    
    var body: some View {
        let maxWidth = min(280, UIScreen.main.bounds.width * 0.7)
        
        VStack(alignment: .leading, spacing: 6) {
            // HStack {
            if let username = username {
                Text(username)
                    .font(.caption2)
                    .bold()
                    .foregroundColor(.white.opacity(0.8))
                    .lineLimit(1)
            } 
            if let highlight = highlight, showHighlight {
                Text(highlight)
                    .font(.caption)
                    .padding(4)
                    .fixedSize(horizontal: false, vertical: true)
                    .background(isCurrentUser ? currentUserHighlight : otherUserHighlight)
                    .foregroundColor(.white)
                    .cornerRadius(8)
            }
            HStack(alignment: .bottom) {
                Text(text)
                    .font(font)
                    .multilineTextAlignment(.leading)
                if let time = time {
                    Text(time)
                        .font(.caption2)
                        .foregroundColor(.white.opacity(0.8))
                }
            }
            
            
        }
        .padding(EdgeInsets(top: 8, leading: 8, bottom: 8, trailing: 8))
        .foregroundColor(.white)
        .background(
            RoundedRectangle(cornerRadius: 6)
                .fill(isCurrentUser ? currentUserColor : otherUserColor)
                .overlay(
                    RoundedRectangle(cornerRadius: 6)
                        .stroke(isCurrentUser ? currentUserColor.opacity(0.2) : otherUserColor.opacity(0.15), lineWidth: 0.5)
                )
            //     MessageBubbleShape(isCurrentUser: isCurrentUser, showTail: showTail)
            //         .fill(isCurrentUser ? currentUserColor : otherUserColor)
        )
        .overlay(alignment: isCurrentUser ? .bottomTrailing: .bottomLeading) {
            if showTail {
                // Circle()
                //     .fill(isCurrentUser ? currentUserColor : otherUserColor)
                //     .frame(width: 6, height: 6)
                //     .overlay(
                //         Circle()
                //             .stroke((isCurrentUser ? currentUserColor.opacity(0.2) : otherUserColor.opacity(0.15)), lineWidth: 0.5)
                //     )
                //                         .offset(x: isCurrentUser ? 8 : -8, y: -3)
                
                //     .shadow(color: (isCurrentUser ? currentUserColor : otherUserColor).opacity(0.3), radius: 2, x: 0, y: 1)
            }
        }
        .frame(maxWidth: maxWidth, alignment: isCurrentUser ? .trailing : .leading)
    }
}
