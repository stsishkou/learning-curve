import FocusKit
import SwiftUI

/// The window under the menu-bar item: the open sessions and the few things set often.
struct MenuBarContent: View {
    let model: AppModel
    /// A grouping other than the chosen one, and the list opened, for a picture of them
    var showing: SessionGrouping?
    var opened = false
    @Environment(\.openSettings) private var openSettings

    var body: some View {
        @Bindable var settings = model.settings
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Plan")
                    .font(.headline)
                Spacer()
                Picker("Grouping", selection: $settings.grouping) {
                    ForEach(SessionGrouping.allCases) { grouping in
                        Text(grouping.name).tag(grouping)
                    }
                }
                .labelsHidden()
                .pickerStyle(.menu)
                .fixedSize()
            }
            SessionList(model: model, grouping: showing ?? settings.grouping, opened: opened)
            if model.focus.snapshot != nil {
                HStack {
                    StatusLines(model: model)
                    if model.focus.offline || model.focus.unreadable {
                        Spacer()
                        Button("Try again", systemImage: "arrow.clockwise") {
                            Task { await model.focus.refresh() }
                        }
                        .controlSize(.small)
                    }
                }
            }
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
        .frame(width: 520)
        .task { await model.focus.refresh() }
    }
}
