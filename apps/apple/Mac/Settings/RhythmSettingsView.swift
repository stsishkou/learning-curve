import FocusKit
import SwiftUI

/// The rhythm of work and breaks. It is the server's: a change here shows on every screen.
struct RhythmSettingsView: View {
    let model: AppModel

    var body: some View {
        if let rhythm = model.focus.snapshot?.state.rhythm {
            let locked = model.focus.waiting || !model.focus.canCommand
            Picker("Rhythm", selection: mode(rhythm)) {
                Text("Whole session").tag(GlassMode.session)
                Text("25 + 5").tag(GlassMode.short)
                Text("50 + 10").tag(GlassMode.long)
                Text("My own").tag(GlassMode.custom)
            }
            .disabled(locked)
            if rhythm.mode == .custom {
                Stepper(value: minutes(rhythm, \.work), in: 1...180) {
                    Text("Work: \(Int(rhythm.work)) min")
                }
                .disabled(locked)
                Stepper(value: minutes(rhythm, \.rest), in: 1...60) {
                    Text("Break: \(Int(rhythm.rest)) min")
                }
                .disabled(locked)
            }
        } else {
            Text("The planner is not connected.")
                .foregroundStyle(.secondary)
        }
    }

    // The value lives on the server, so the control sends a press instead of holding state of its own.
    private func mode(_ rhythm: FocusRhythm) -> Binding<GlassMode> {
        Binding(
            get: { rhythm.mode },
            set: { model.press(.rhythm(FocusRhythm(mode: $0, work: rhythm.work, rest: rhythm.rest))) }
        )
    }

    private func minutes(_ rhythm: FocusRhythm, _ part: WritableKeyPath<FocusRhythm, Double>) -> Binding<Double> {
        Binding(
            get: { rhythm[keyPath: part] },
            set: { value in
                var next = rhythm
                next[keyPath: part] = value
                model.press(.rhythm(next))
            }
        )
    }
}
