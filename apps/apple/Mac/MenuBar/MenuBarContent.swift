import FocusKit
import SwiftUI

/// The window under the menu-bar item: today's sessions and the few things set often.
struct MenuBarContent: View {
    let model: AppModel
    @Environment(\.openSettings) private var openSettings

    var body: some View {
        @Bindable var settings = model.settings
        VStack(alignment: .leading, spacing: 10) {
            Text("Today")
                .font(.headline)
            SessionList(model: model)
            StatusLines(model: model)
            Divider()
            Picker("Face", selection: $settings.face) {
                ForEach(FaceKind.allCases) { face in
                    Text(face.name).tag(face)
                }
            }
            .pickerStyle(.segmented)
            Toggle("Show the floating timer", isOn: $settings.floating)
            HStack {
                Button("Settings…") {
                    // An app without a Dock icon is not in front: its window would open behind the others.
                    NSApplication.shared.activate()
                    openSettings()
                }
                Spacer()
                Button("Quit") { NSApplication.shared.terminate(nil) }
            }
        }
        .padding(14)
        .frame(width: 340)
        .task { await model.focus.refresh() }
    }
}
