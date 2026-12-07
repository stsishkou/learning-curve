import FocusKit
import SwiftUI

@main
struct LearningCurveApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @State private var model = AppModel.shared

    var body: some Scene {
        // The menu-bar item is AppKit's (`StatusItemController`): this scene is the app's only one.
        Settings {
            SettingsView(model: model)
        }
    }
}
