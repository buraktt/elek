import SwiftUI

struct SplashScreen: View {
    var body: some View {
        VStack {
            Image("elek")
                .resizable()
                .scaledToFit()
                .frame(width: 200, height: 200)

            Text(LocalizedStrings.Login.welcome)
                .font(.elekDisplay)
                .tracking(-0.8)
                .foregroundColor(ElekColor.ink)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .elekCanvas()
    }
}

struct SplashScreen_Previews: PreviewProvider {
    static var previews: some View {
        SplashScreen()
    }
}
