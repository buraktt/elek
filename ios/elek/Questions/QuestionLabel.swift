import SwiftUI

struct QuestionText: View {
    let text: String
    var body: some View {
        RaisedBox(boxColor: Color(red: 41 / 255, green: 62 / 255, blue: 95 / 255)) {
            Text(text)
                .font(Font.custom("HelvetiHand", size: 22))
                .foregroundColor(Color(red: 223 / 255, green: 226 / 255, blue: 231 / 255))
                .multilineTextAlignment(.center)
                .padding(.vertical, 16)
                .padding(.horizontal, 16)
        }
    }
}

struct QuestionText_Previews: PreviewProvider {
    static var previews: some View {
        QuestionText(text: "Sample Question")
            .previewLayout(.sizeThatFits)
            .padding()
    }
}
