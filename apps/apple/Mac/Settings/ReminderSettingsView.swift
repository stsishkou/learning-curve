import SwiftUI

/// The reminder mark: what it reminds of, how it looks and how much it may move.
struct ReminderSettingsView: View {
    let settings: AppSettings

    var body: some View {
        @Bindable var settings = settings
        Form {
            Section {
                Toggle(isOn: $settings.mark) {
                    Text("Show the reminder mark")
                    Text("A small breathing point on the desktop that grows as the time runs out. The pointer on it says what it is for, and a click does it.")
                }
            }
            if settings.mark {
                Section("What it reminds of") {
                    Toggle("Before a session starts", isOn: $settings.markSessions)
                    if settings.markSessions {
                        Picker(selection: $settings.markLead) {
                            ForEach(AppSettings.leads, id: \.self) { minutes in
                                Text("\(minutes) min").tag(minutes)
                            }
                        } label: {
                            Text("How long before")
                            Text("A session with a reminder of its own keeps it.")
                        }
                    }
                    Toggle("When a work block or a break ends", isOn: $settings.markBlocks)
                }
                Section("Look") {
                    MarkLookPicker(look: $settings.markLook, tint: settings.tint.color ?? .accentColor)
                    if settings.markLook == .smudge {
                        Toggle(isOn: $settings.markWander) {
                            Text("Wander when the time is over")
                            Text("Past its zero the smudge drifts slowly around its place, wider the longer it waits.")
                        }
                    }
                    Picker("Tiny countdown under the mark", selection: $settings.markDigits) {
                        ForEach(MarkDigits.allCases) { digits in
                            Text(digits.name).tag(digits)
                        }
                    }
                }
                Section("Behaviour") {
                    Toggle("Can be dragged", isOn: $settings.markMovable)
                    Toggle(isOn: $settings.markFidget) {
                        Text("Fidget")
                        Text("Every 30–60 seconds the mark hops somewhere else and draws its path on the way.")
                    }
                    Picker(selection: $settings.markSnooze) {
                        Text("Off").tag(0)
                        ForEach(AppSettings.snoozes, id: \.self) { minutes in
                            Text("\(minutes) min").tag(minutes)
                        }
                    } label: {
                        Text("Snooze")
                        Text("With a snooze, the card under the pointer has a Later button. Without one, the mark stays until it is answered.")
                    }
                }
            }
        }
        .formStyle(.grouped)
    }
}
