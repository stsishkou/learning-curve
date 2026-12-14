import FocusKit
import ServiceManagement
import SwiftUI

/// Where the planner is, and how the app starts and is reached from the keyboard.
struct GeneralSettings: View {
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
            Section("Shortcut") {
                Toggle(isOn: $settings.hotKey) {
                    Text("Start and pause with ⌃⌥P")
                    Text("Works in any app.")
                }
                Toggle(isOn: $settings.noteHotKey) {
                    Text("Add to the note with ⌃⌥N")
                    Text("A line for the note of the session timed or due now, from any app.")
                }
            }
            Section("Sleep") {
                Toggle(isOn: $settings.awake) {
                    Text("Stay awake on power")
                    Text("On mains power the Mac does not fall asleep by itself, so the phone reaches the planner over Tailscale; the display may still sleep.")
                }
            }
            Section("Start and login") {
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
