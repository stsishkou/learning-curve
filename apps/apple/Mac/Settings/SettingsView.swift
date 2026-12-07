import SwiftUI

/// Settings, a tab for each part of the app: one long list hid what belonged together.
struct SettingsView: View {
    let model: AppModel
    @State private var pane = SettingsPane.general

    /// Every tab has the same room, so the window does not jump from one to the next; a longer tab scrolls.
    static let size = CGSize(width: 640, height: 700)

    var body: some View {
        TabView(selection: $pane) {
            ForEach(SettingsPane.allCases) { pane in
                Tab(pane.name, systemImage: pane.symbol, value: pane) {
                    SettingsView.content(pane, model: model)
                }
            }
        }
        .frame(width: Self.size.width, height: Self.size.height)
        .background { ThinScrollers(showing: pane) }
    }

    @ViewBuilder
    static func content(_ pane: SettingsPane, model: AppModel) -> some View {
        switch pane {
        case .general: GeneralSettings(model: model)
        case .menu: MenuSettings(settings: model.settings)
        case .timer: TimerSettings(model: model)
        case .mark: ReminderSettingsView(settings: model.settings)
        case .connection:
            Form {
                Section("Connection") {
                    ConnectionSection(model: model)
                }
            }
            .formStyle(.grouped)
        }
    }
}
