import FocusKit
import SwiftUI

/// What the menu-bar item and its menu show.
struct MenuSettings: View {
    let settings: AppSettings

    var body: some View {
        @Bindable var settings = settings
        Form {
            Section("Menu") {
                Toggle("Show the time in the menu bar", isOn: $settings.showsTime)
                Toggle("Show the next start in the menu bar", isOn: $settings.showsNext)
                Picker("Sessions ahead", selection: $settings.ahead) {
                    Text("Today only").tag(0)
                    Text("3 days").tag(3)
                    Text("A week").tag(7)
                    Text("Two weeks").tag(14)
                }
                Picker("Grouping", selection: $settings.grouping) {
                    ForEach(SessionGrouping.allCases) { grouping in
                        Text(grouping.name).tag(grouping)
                    }
                }
            }
        }
        .formStyle(.grouped)
    }
}
