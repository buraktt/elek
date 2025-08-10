import SwiftUI

struct CategoryTag: View {
    let category: String
    var body: some View {
        Text(category)
          .font(Font.custom("HelvetiHand", size: 13))
          .foregroundColor(.white)
          .padding(.horizontal, 12)
          .padding(.vertical, 4)
          .background(LinearGradient(gradient: Gradient(colors: [.blue, .purple]), startPoint: .leading, endPoint: .trailing))
          .cornerRadius(12)
          .shadow(color: .purple.opacity(0.2), radius: 4, x: 0, y: 2)
    }
}