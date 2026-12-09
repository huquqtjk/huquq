import SwiftUI

/// TAJIK INVENTOR ACADEMY — барномаи таълимии бе интернет (iPhone ва iPad).
/// Таҳиягар: Лакимов Абдураҳмон.
@main
struct TJInventorAcademyApp: App {
    var body: some Scene {
        WindowGroup {
            WebContainer()
                .ignoresSafeArea(.container, edges: .bottom)
                .background(Color(red: 10 / 255, green: 22 / 255, blue: 40 / 255).ignoresSafeArea())
                .preferredColorScheme(.dark)
        }
    }
}
