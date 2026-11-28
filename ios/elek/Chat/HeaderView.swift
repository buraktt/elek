import SwiftUI

struct HeaderView: View {
    let text: String
    var isFlipped: Bool = true
    var id: String? = nil

    var body: some View {
        Text(text)
            .font(.caption)
            .bold()
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(
                RoundedRectangle(cornerRadius: 16)
                    .fill(Color(.secondarySystemBackground).opacity(0.8))
            )
            .rotationEffect(.degrees(isFlipped ? 180 : 0))
            .scaleEffect(x: isFlipped ? -1 : 1, y: 1, anchor: .center)
            .frame(maxWidth: .infinity, alignment: .center)
            .id(id)
    }
}

struct HeaderView_Previews: PreviewProvider {
    static var previews: some View {
        Group {
            HeaderView(text: "Today")
            HeaderView(text: "Yesterday", isFlipped: false)
        }
        .previewLayout(.sizeThatFits)
        .padding()
    }
}
