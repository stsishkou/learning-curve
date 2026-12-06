import FocusKit
import ServiceManagement
import SwiftUI

struct SettingsView: View {
    let model: AppModel
    @State private var address = ""
    @State private var atLogin = SMAppService.mainApp.status == .enabled
    @State private var loginProblem = ""

    var body: some View {
        @Bindable var settings = model.settings
        Form {
            Section("Planner") {
                TextField("Server address", text: $address, prompt: Text(verbatim: ServerAddress.fallbackText))
                    .onSubmit(connect)
                if ServerAddress.parse(address) == nil {
                    Text("An address starts with http:// or https://")
                        .font(.caption)
                        .foregroundStyle(.red)
                } else if address != settings.address {
                    Button("Connect", action: connect)
                }
            }
            Section("Connection") {
                ConnectionSection(model: model)
            }
            Section("Menu") {
                Toggle("Show the time in the menu bar", isOn: $settings.showsTime)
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
            Section("Timer") {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Face")
                    FacePicker(face: $settings.face, counting: settings.counting, tint: settings.tint.color ?? .accentColor)
                }
                Picker(selection: $settings.counting) {
                    Text("As the face reads").tag(TimeCounting.face)
                    Text("Time passed").tag(TimeCounting.up)
                    Text("Time left").tag(TimeCounting.down)
                } label: {
                    Text("Time shown")
                    Text("A break always counts down. Past the end of a block the time passed is shown.")
                }
                VStack(alignment: .leading, spacing: 8) {
                    Text("Colour")
                    TintPicker(tint: $settings.tint)
                    Text("The first one is the colour of the session's calendar. A break is green and a block that ran out is orange, whatever is chosen.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Toggle("Keep the face still", isOn: $settings.still)
                Toggle("Show the floating timer", isOn: $settings.floating)
                Toggle("Float above full-screen apps", isOn: $settings.aboveFullScreen)
                Toggle(isOn: $settings.magicClinger) {
                    Text("Magic clinger")
                    Text("Dragged to a side or a corner of the screen, the timer clings there and shrinks; the pointer opens it.")
                }
                Toggle("Chime when a block ends", isOn: $settings.sound)
                Toggle(isOn: $settings.hotKey) {
                    Text("Start and pause with ⌃⌥P")
                    Text("Works in any app.")
                }
            }
            Section("Reminder mark") {
                ReminderSettingsView(settings: model.settings)
            }
            Section("Breaks") {
                RhythmSettingsView(model: model)
            }
            Section {
                Toggle("Open at login", isOn: $atLogin)
                    .onChange(of: atLogin) { _, wanted in setLogin(wanted) }
                if !loginProblem.isEmpty {
                    Text(verbatim: loginProblem)
                        .font(.caption)
                        .foregroundStyle(.red)
                }
            }
        }
        .formStyle(.grouped)
        .frame(width: 420)
        .onAppear { address = settings.address }
    }

    private func connect() {
        guard ServerAddress.parse(address) != nil else { return }
        model.settings.address = address
        model.connect()
    }

    private func setLogin(_ wanted: Bool) {
        guard wanted != (SMAppService.mainApp.status == .enabled) else { return }
        do {
            if wanted { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
            loginProblem = ""
        } catch {
            loginProblem = error.localizedDescription
            atLogin = SMAppService.mainApp.status == .enabled
        }
    }
}
