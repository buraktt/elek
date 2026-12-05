import SwiftUI

/// A reusable input bar used for comments and chat messages.
/// The bar sits on `surface`, the field on `surfaceMuted` and the send action is
/// the pink deep tone of the palette (see `.agents/docs/design.md`).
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
         onSend: @escaping () -> Void)
    {
        self.placeholder = placeholder
        _text = text
        self.maxLength = maxLength
        self.lineLimit = lineLimit
        self.filled = filled
        self.strokeColor = strokeColor
        self.onSend = onSend
    }

    var body: some View {
        // compute disabled state once so we can reuse it for styling
        HStack(spacing: ElekSpacing.md) {
            let isSendDisabled = text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty

            TextField(placeholder, text: $text, axis: .vertical)
                .lineLimit(lineLimit)
                .font(.elekBody)
                .foregroundColor(ElekColor.ink)
                .padding(.vertical, ElekSpacing.sm)
                .padding(.horizontal, ElekSpacing.md)
                .background(
                    RoundedRectangle(cornerRadius: ElekRadius.button)
                        .fill(filled ? ElekColor.surfaceMuted : Color.clear)
                        .overlay(
                            RoundedRectangle(cornerRadius: ElekRadius.button)
                                .stroke(strokeColor ?? ElekColor.hairline, lineWidth: 1)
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
                        .fill(isSendDisabled ? ElekColor.surfaceMuted : ElekColor.pinkDeep)
                        .frame(width: 40, height: 40)
                        .overlay(
                            Circle()
                                .stroke(isSendDisabled ? ElekColor.hairline : Color.clear, lineWidth: 1)
                        )

                    Image(systemName: "paperplane.fill")
                        .font(.system(size: 17, weight: .semibold))
                        .foregroundColor(isSendDisabled ? ElekColor.inkFaint : ElekColor.pinkDeep.readableForeground)
                }
            }
            .disabled(isSendDisabled)
            .buttonStyle(PlainButtonStyle())
            .accessibilityLabel("Send")
        }
        .padding(.horizontal, ElekSpacing.md)
        .padding(.vertical, ElekSpacing.sm)
        .background(filled ? ElekColor.surface : Color.clear)
        // top border for the whole bar
        .overlay(
            Rectangle()
                .frame(height: 1)
                .foregroundColor(ElekColor.hairline),
            alignment: .top
        )
    }
}

struct InputBarView_Previews: PreviewProvider {
    static var previews: some View {
        Group {
            InputBarView(placeholder: "Message", text: .constant(""), onSend: {})
                .previewLayout(.sizeThatFits)

            InputBarView(placeholder: "Message", text: .constant("Hello"), filled: false, strokeColor: ElekColor.hairline, onSend: {})
                .previewLayout(.sizeThatFits)
        }
    }
}
