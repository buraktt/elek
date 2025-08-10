import SwiftUI

struct BadgeDetailScreen: View {
    let badgeInfo: BadgeInfo

    var body: some View {
        VStack(spacing: 20) {
            Image(badgeInfo.image)
                .resizable()
                .aspectRatio(contentMode: .fit)
                .frame(width: 100, height: 100)

            Text(badgeInfo.badge)
                .font(.largeTitle)

            Text(badgeInfo.type)
                .font(.headline)
                .foregroundColor(.secondary)

            Text(badgeInfo.description)
                .font(.body)
                .padding()

            Text("How to get it:")
                .font(.headline)
            Text(badgeInfo.howToGet)
                .font(.body)
                .padding()

            Spacer()
        }
        .padding()
        .navigationTitle("Badge Details")
    }
}
