import SwiftUI

/// What a right click on the floating timer offers: its buttons of the moment in words, and the ways out of it.
struct TimerMenu: View {
    var scene: TimerScene
    let model: AppModel
    var hide: @MainActor () -> Void

    var body: some View {
        ForEach(scene.actions) { action in
            Button(action.title, systemImage: action.symbol) { scene.press(action.press) }
                .disabled(action.disabled || scene.locked)
        }
        Divider()
        Button("Hide the timer", systemImage: "xmark", action: hide)
        Button("Open the planner", systemImage: "arrow.up.forward") { PlannerOpener.open(settings: model.settings) }
        Button("Settings…", systemImage: "gearshape", action: SettingsOpener.open)
    }
}
