import SwiftUI

/// Pill naming the category of the question shown in the navigation bar.
struct CategoryTag: View {
    let categoryId: String
    @EnvironmentObject var categoryStore: CategoryStore

    var body: some View {
        PastelPill(text: categoryStore.getCategoryLabel(for: categoryId), tone: ElekColor.pink)
    }
}
