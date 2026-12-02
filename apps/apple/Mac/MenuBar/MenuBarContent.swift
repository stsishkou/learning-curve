import FocusKit
import SwiftUI

/// The popover under the menu-bar item: the open sessions and the few things set often.
struct MenuBarContent: View {
    let model: AppModel
    /// A grouping other than the chosen one, for a picture of it
    var showing: SessionGrouping?
    /// The day's view with the day done and its offer open, for a picture of it
    var posed: Bool?

    var body: some View {
        @Bindable var settings = model.settings
        let daily = posed != nil || (showing == nil && settings.mode == .today)
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Picker("View", selection: $settings.mode) {
                    ForEach(MenuMode.allCases) { mode in
                        Text(mode.name).tag(mode)
                    }
                }
                .labelsHidden()
                .pickerStyle(.segmented)
                .fixedSize()
                Spacer()
                if !daily {
                    Picker("Grouping", selection: $settings.grouping) {
                        ForEach(SessionGrouping.allCases) { grouping in
                            Text(grouping.name).tag(grouping)
                        }
                    }
                    .labelsHidden()
                    .pickerStyle(.menu)
                    .fixedSize()
                }
                // A button that stays pressed, not a checkbox: it shows and hides a thing on the screen, as the
                // timer's own cross does, and is no setting to tick. Last in the row: it stands still when the
                // picker beside it comes and goes with the view.
                Toggle("Floating timer", systemImage: "pip", isOn: $settings.floating)
                    .toggleStyle(.button)
                    .labelStyle(.iconOnly)
                    .help(Text("Show the floating timer"))
            }
            if daily {
                TodayView(model: model, posed: posed == true)
            } else {
                SessionList(model: model, grouping: showing ?? settings.grouping)
            }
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
                Button("Settings…", action: SettingsOpener.open)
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
