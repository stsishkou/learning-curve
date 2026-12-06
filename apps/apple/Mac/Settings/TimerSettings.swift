import FocusKit
import SwiftUI

/// The timer: its face, its floating window, and the rhythm of work and breaks it follows.
struct TimerSettings: View {
    let model: AppModel

    var body: some View {
        @Bindable var settings = model.settings
        Form {
            Section("Face") {
                FacePicker(face: $settings.face, counting: settings.counting, tint: settings.tint.color ?? .accentColor)
                Picker(selection: $settings.counting) {
                    Text("As the face reads").tag(TimeCounting.face)
                    Text("Time passed").tag(TimeCounting.up)
                    Text("Time left").tag(TimeCounting.down)
                } label: {
                    Text("Time shown")
                    Text("A break always counts down. Past the end of a block the time passed is shown.")
                }
                Toggle("Keep the face still", isOn: $settings.still)
            }
            Section("Colour") {
                TintPicker(tint: $settings.tint)
                Text("The first one is the colour of the session's calendar. A break is green and a block that ran out is orange, whatever is chosen.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Section("Floating timer") {
                Toggle("Show the floating timer", isOn: $settings.floating)
                Toggle("Float above full-screen apps", isOn: $settings.aboveFullScreen)
                Toggle(isOn: $settings.magicClinger) {
                    Text("Magic clinger")
                    Text("Dragged to a side or a corner of the screen, the timer clings there and shrinks; the pointer opens it.")
                }
            }
            Section("Breaks") {
                RhythmSettingsView(model: model)
                Toggle("Chime when a block ends", isOn: $settings.sound)
            }
        }
        .formStyle(.grouped)
    }
}
