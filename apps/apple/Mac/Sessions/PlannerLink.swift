import SwiftUI

struct PlannerLink: View {
    let model: AppModel

    var body: some View {
        Link(destination: model.settings.base) {
            Label("Open the planner", systemImage: "arrow.up.forward")
        }
        .pointerStyle(.link)
    }
}
