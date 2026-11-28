import SwiftUI

struct SplashScreen: View {
    var body: some View {
        VStack {
            Image("elek")
                .resizable()
                .scaledToFit()
                .frame(width: 200, height: 200)
            
            Text("Elek")
                .font(.largeTitle)
                .fontWeight(.bold)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.white)
        .edgesIgnoringSafeArea(.all)
    }
}

struct SplashScreen_Previews: PreviewProvider {
    static var previews: some View {
        SplashScreen()
    }
}
