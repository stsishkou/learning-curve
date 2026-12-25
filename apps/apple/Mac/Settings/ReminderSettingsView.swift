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
                        Text("Now and then the mark hops somewhere else and draws its path on the way.")
                    }
                    if settings.markFidget {
                        Picker("How often it hops", selection: $settings.markFidgetEvery) {
                            Text("At random, every 30–60 s").tag(0)
                            ForEach(AppSettings.fidgetPaces, id: \.self) { seconds in
                                if seconds < 60 {
                                    Text("Every \(seconds) s").tag(seconds)
                                } else {
                                    Text("Every \(seconds / 60) min").tag(seconds)
                                }
                            }
                        }
                    }
                    Toggle(isOn: $settings.markWander) {
                        Text("Wander when the time is over")
                        Text("Past its zero the mark drifts slowly around its place, wider the longer it waits.")
                    }
                    Picker(selection: $settings.markSnooze) {
                        Text("Off").tag(0)
                        ForEach(AppSettings.snoozes, id: \.self) { minutes in
                            Text("\(minutes) min").tag(minutes)
                        }
                    } label: {
                        Text("A bit later")
                        Text("A button on the card that hides the mark for this long. The event stays where it is in the plan.")
                    }
                    Picker(selection: $settings.markLater) {
                        Text("Off").tag(0)
                        ForEach(AppSettings.laters, id: \.self) { minutes in
                            Text("\(minutes) min").tag(minutes)
                        }
                    } label: {
                        Text("Later")
                        Text("A button on the card that moves the event itself about this much later in the plan. Put off again the same day, it moves 30 min, then 1 h, then 2 h; past the last study hours it goes to the next free time on another day.")
                    }
                    Toggle(isOn: $settings.markShift) {
                        Text("Shift later")
                        Text("A second button that also moves the events the move would overlap, each to the end of the one before it.")
                    }
                    .disabled(settings.markLater == 0)
                }
            }
        }
        .formStyle(.grouped)
    }
}
