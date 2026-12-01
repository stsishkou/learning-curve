import FocusKit
import SwiftUI

/// The window under the menu-bar item: the open sessions and the few things set often.
struct MenuBarContent: View {
    let model: AppModel
    /// A grouping other than the chosen one, for a picture of it
    var showing: SessionGrouping?
    @Environment(\.openSettings) private var openSettings

    var body: some View {
        @Bindable var settings = model.settings
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Plan")
                    .font(.headline)
                Spacer()
                // A button that stays pressed, not a checkbox: it shows and hides a thing on the screen, as the
                // timer's own cross does, and is no setting to tick.
                Toggle("Floating timer", systemImage: "pip", isOn: $settings.floating)
                    .toggleStyle(.button)
                    .labelStyle(.iconOnly)
                    .help(Text("Show the floating timer"))
                Picker("Grouping", selection: $settings.grouping) {
                    ForEach(SessionGrouping.allCases) { grouping in
                        Text(grouping.name).tag(grouping)
                    }
                }
                .labelsHidden()
                .pickerStyle(.menu)
                .fixedSize()
            }
            SessionList(model: model, grouping: showing ?? settings.grouping)
            // The question is the floating timer's too, but the timer may be hidden.
            if let confirm = model.focus.confirm {
                FinishConfirmView(model: model, confirm: confirm)
                    .padding(10)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(.quinary, in: .rect(cornerRadius: 10))
            }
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
            HStack {
                Button("Settings…") {
                    // An app without a Dock icon is not in front: its window would open behind the others.
                    NSApplication.shared.activate()
                    openSettings()
                }
                .keyboardShortcut(",")
                Spacer()
                Button("Quit") { NSApplication.shared.terminate(nil) }
                    .keyboardShortcut("q")
            }
        }
        .padding(14)
        .frame(width: 520)
        .task { await model.focus.refresh() }
    }
}
