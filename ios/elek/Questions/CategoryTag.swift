import SwiftUI

struct CategoryTag: View {
    let categoryId: String
    @EnvironmentObject var categoryStore: CategoryStore

    var body: some View {
        HStack {
            Text(categoryStore.getCategoryLabel(for: categoryId))
                .font(Font.custom("HelvetiHand", size: 13))
                .foregroundColor(.white)
                .padding(8)
        }
        .background(Color(red: 246 / 255, green: 93 / 255, blue: 188 / 255))
        .cornerRadius(12)
    }
}
