import SwiftUI

/// TJ LEGAL CASES — барномаи таълимии бе интернет (iPhone ва iPad).
@main
struct TJLegalCasesApp: App {
    var body: some Scene {
        WindowGroup {
            WebContainer()
                .ignoresSafeArea(.container, edges: .bottom)
                .background(Color(red: 15 / 255, green: 29 / 255, blue: 51 / 255).ignoresSafeArea())
                .preferredColorScheme(.light)
        }
    }
}
