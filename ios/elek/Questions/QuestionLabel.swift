import SwiftUI

struct QuestionLabel: View {
    let label: String
    var body: some View {
        RaisedBox(boxColor:Color(red: 99/255, green: 230/255, blue: 190/255)) {
            Text(label)
                .font(Font.custom("HelvetiHand", size: 22))
                .foregroundColor(.black)
                .multilineTextAlignment(.center)
                .padding(.vertical, 16)
                .padding(.horizontal, 16)
        }
    }
}


// struct SavedBoxShadowList: View {
//     var body: some View {
//         Text("Your content here")
//             .padding()
//             .background(
//                 RoundedRectangle(cornerRadius: 10)
//                     .fill(Color.yellow)
//                     .shadow(color: .black, radius: 0, x: 0, y: 4) // Matches 0px 4px 0px shadow
//             )
//     }
// }

// struct SavedBoxShadowList_Previews: PreviewProvider {
//     static var previews: some View {
//         SavedBoxShadowList()
//             .padding()
//             .previewLayout(.sizeThatFits)
//     }
// }