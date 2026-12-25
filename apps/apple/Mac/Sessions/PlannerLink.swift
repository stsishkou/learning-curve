import SwiftUI

struct PlannerLink: View {
    let model: AppModel

    var body: some View {
        Link(destination: model.settings.base) {
            Label("Open the planner", systemImage: "arrow.up.forward")
        }
        .pointerStyle(.link)
        // A link by its look; where it opens is MAC-open-planner's to say.
        .environment(\.openURL, OpenURLAction { _ in
            PlannerOpener.open(settings: model.settings)
            return .handled
        })
    }
}
