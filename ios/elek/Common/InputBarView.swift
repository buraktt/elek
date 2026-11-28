import SwiftUI

/// A reusable input bar used for comments and chat messages.
struct InputBarView: View {
    let placeholder: String
    @Binding var text: String
    let maxLength: Int
    let lineLimit: Int
    let filled: Bool
    let strokeColor: Color?
    let onSend: () -> Void

    init(placeholder: String,
         text: Binding<String>,
         maxLength: Int = 500,
         lineLimit: Int = 5,
         filled: Bool = true,
         strokeColor: Color? = nil,
         onSend: @escaping () -> Void) {
        self.placeholder = placeholder
        self._text = text
        self.maxLength = maxLength
        self.lineLimit = lineLimit
        self.filled = filled
        self.strokeColor = strokeColor
        self.onSend = onSend
    }

    var body: some View {
        // compute disabled state once so we can reuse it for styling
        HStack(spacing: 12) {
            let isSendDisabled = text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty

            TextField(placeholder, text: $text, axis: .vertical)
                .lineLimit(lineLimit)
                .padding(.vertical, 8)
                .padding(.horizontal, 12)
                .background(
                    RoundedRectangle(cornerRadius: 20)
                        .fill(filled ? Color(UIColor { traitCollection in
                            traitCollection.userInterfaceStyle == .dark ? UIColor.secondarySystemBackground : .white
                        }) : Color.clear)
                        .overlay(
                            RoundedRectangle(cornerRadius: 20)
                                .stroke(strokeColor ?? Color(.separator), lineWidth: 1)
                        )
                )
                .onChange(of: text) {
                    if text.count > maxLength {
                        text = String(text.prefix(maxLength))
                    }
                }

            Button(action: onSend) {
                ZStack {
                    Circle()
                        .fill(isSendDisabled ? Color(UIColor.systemGray4) : Color.accentColor)
                        .frame(width: 40, height: 40)

                    Image(systemName: "paperplane.fill")
                        .font(.system(size: 18, weight: .semibold))
                        .foregroundColor(isSendDisabled ? Color(.systemGray2) : Color.white)
                }
            }
            .disabled(isSendDisabled)
            .buttonStyle(PlainButtonStyle())
            .accessibilityLabel("Send")
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(filled ? Color(.secondarySystemBackground) : Color.clear)
        // top border for the whole bar
        .overlay(
            Rectangle()
                .frame(height: 1)
                .foregroundColor(Color(.separator)),
            alignment: .top
        )
    }
}

struct InputBarView_Previews: PreviewProvider {
    static var previews: some View {
        Group {
            InputBarView(placeholder: "Message", text: .constant(""), onSend: {})
                .previewLayout(.sizeThatFits)

            InputBarView(placeholder: "Message", text: .constant("Hello"), filled: false, strokeColor: Color.gray, onSend: {})
                .previewLayout(.sizeThatFits)
        }
    }
}
